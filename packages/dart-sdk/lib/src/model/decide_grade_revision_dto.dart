//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'decide_grade_revision_dto.g.dart';

/// DecideGradeRevisionDto
///
/// Properties:
/// * [decision]
@BuiltValue()
abstract class DecideGradeRevisionDto
    implements Built<DecideGradeRevisionDto, DecideGradeRevisionDtoBuilder> {
  @BuiltValueField(wireName: r'decision')
  DecideGradeRevisionDtoDecisionEnum get decision;
  // enum decisionEnum {  APPROVE,  REJECT,  };

  DecideGradeRevisionDto._();

  factory DecideGradeRevisionDto([
    void updates(DecideGradeRevisionDtoBuilder b),
  ]) = _$DecideGradeRevisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DecideGradeRevisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DecideGradeRevisionDto> get serializer =>
      _$DecideGradeRevisionDtoSerializer();
}

class _$DecideGradeRevisionDtoSerializer
    implements PrimitiveSerializer<DecideGradeRevisionDto> {
  @override
  final Iterable<Type> types = const [
    DecideGradeRevisionDto,
    _$DecideGradeRevisionDto,
  ];

  @override
  final String wireName = r'DecideGradeRevisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DecideGradeRevisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(DecideGradeRevisionDtoDecisionEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DecideGradeRevisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required DecideGradeRevisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DecideGradeRevisionDtoDecisionEnum,
                    ),
                  )
                  as DecideGradeRevisionDtoDecisionEnum;
          result.decision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DecideGradeRevisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DecideGradeRevisionDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class DecideGradeRevisionDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVE')
  static const DecideGradeRevisionDtoDecisionEnum APPROVE =
      _$decideGradeRevisionDtoDecisionEnum_APPROVE;
  @BuiltValueEnumConst(wireName: r'REJECT')
  static const DecideGradeRevisionDtoDecisionEnum REJECT =
      _$decideGradeRevisionDtoDecisionEnum_REJECT;

  static Serializer<DecideGradeRevisionDtoDecisionEnum> get serializer =>
      _$decideGradeRevisionDtoDecisionEnumSerializer;

  const DecideGradeRevisionDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<DecideGradeRevisionDtoDecisionEnum> get values =>
      _$decideGradeRevisionDtoDecisionEnumValues;
  static DecideGradeRevisionDtoDecisionEnum valueOf(String name) =>
      _$decideGradeRevisionDtoDecisionEnumValueOf(name);
}
