//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_salary_state_dto.g.dart';

/// AlumniOutcomesSalaryStateDto
///
/// Properties:
/// * [state]
/// * [reason]
@BuiltValue()
abstract class AlumniOutcomesSalaryStateDto
    implements
        Built<
          AlumniOutcomesSalaryStateDto,
          AlumniOutcomesSalaryStateDtoBuilder
        > {
  @BuiltValueField(wireName: r'state')
  AlumniOutcomesSalaryStateDtoStateEnum get state;
  // enum stateEnum {  NOT_MEASURED,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  AlumniOutcomesSalaryStateDto._();

  factory AlumniOutcomesSalaryStateDto([
    void updates(AlumniOutcomesSalaryStateDtoBuilder b),
  ]) = _$AlumniOutcomesSalaryStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesSalaryStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesSalaryStateDto> get serializer =>
      _$AlumniOutcomesSalaryStateDtoSerializer();
}

class _$AlumniOutcomesSalaryStateDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesSalaryStateDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesSalaryStateDto,
    _$AlumniOutcomesSalaryStateDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesSalaryStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesSalaryStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(AlumniOutcomesSalaryStateDtoStateEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesSalaryStateDto object, {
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
    required AlumniOutcomesSalaryStateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesSalaryStateDtoStateEnum,
                    ),
                  )
                  as AlumniOutcomesSalaryStateDtoStateEnum;
          result.state = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesSalaryStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesSalaryStateDtoBuilder();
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

class AlumniOutcomesSalaryStateDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_MEASURED')
  static const AlumniOutcomesSalaryStateDtoStateEnum NOT_MEASURED =
      _$alumniOutcomesSalaryStateDtoStateEnum_NOT_MEASURED;

  static Serializer<AlumniOutcomesSalaryStateDtoStateEnum> get serializer =>
      _$alumniOutcomesSalaryStateDtoStateEnumSerializer;

  const AlumniOutcomesSalaryStateDtoStateEnum._(String name) : super(name);

  static BuiltSet<AlumniOutcomesSalaryStateDtoStateEnum> get values =>
      _$alumniOutcomesSalaryStateDtoStateEnumValues;
  static AlumniOutcomesSalaryStateDtoStateEnum valueOf(String name) =>
      _$alumniOutcomesSalaryStateDtoStateEnumValueOf(name);
}
