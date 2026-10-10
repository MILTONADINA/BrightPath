//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'decide_library_fine_appeal_dto.g.dart';

/// DecideLibraryFineAppealDto
///
/// Properties:
/// * [intentId] - Client-minted idempotency intent; a retry returns the first effect
/// * [decision]
/// * [reasoning]
@BuiltValue()
abstract class DecideLibraryFineAppealDto
    implements
        Built<DecideLibraryFineAppealDto, DecideLibraryFineAppealDtoBuilder> {
  /// Client-minted idempotency intent; a retry returns the first effect
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'decision')
  DecideLibraryFineAppealDtoDecisionEnum get decision;
  // enum decisionEnum {  UPHOLD,  REVERSE,  };

  @BuiltValueField(wireName: r'reasoning')
  String get reasoning;

  DecideLibraryFineAppealDto._();

  factory DecideLibraryFineAppealDto([
    void updates(DecideLibraryFineAppealDtoBuilder b),
  ]) = _$DecideLibraryFineAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DecideLibraryFineAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DecideLibraryFineAppealDto> get serializer =>
      _$DecideLibraryFineAppealDtoSerializer();
}

class _$DecideLibraryFineAppealDtoSerializer
    implements PrimitiveSerializer<DecideLibraryFineAppealDto> {
  @override
  final Iterable<Type> types = const [
    DecideLibraryFineAppealDto,
    _$DecideLibraryFineAppealDto,
  ];

  @override
  final String wireName = r'DecideLibraryFineAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DecideLibraryFineAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(DecideLibraryFineAppealDtoDecisionEnum),
    );
    yield r'reasoning';
    yield serializers.serialize(
      object.reasoning,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DecideLibraryFineAppealDto object, {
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
    required DecideLibraryFineAppealDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DecideLibraryFineAppealDtoDecisionEnum,
                    ),
                  )
                  as DecideLibraryFineAppealDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'reasoning':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasoning = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DecideLibraryFineAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DecideLibraryFineAppealDtoBuilder();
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

class DecideLibraryFineAppealDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UPHOLD')
  static const DecideLibraryFineAppealDtoDecisionEnum UPHOLD =
      _$decideLibraryFineAppealDtoDecisionEnum_UPHOLD;
  @BuiltValueEnumConst(wireName: r'REVERSE')
  static const DecideLibraryFineAppealDtoDecisionEnum REVERSE =
      _$decideLibraryFineAppealDtoDecisionEnum_REVERSE;

  static Serializer<DecideLibraryFineAppealDtoDecisionEnum> get serializer =>
      _$decideLibraryFineAppealDtoDecisionEnumSerializer;

  const DecideLibraryFineAppealDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<DecideLibraryFineAppealDtoDecisionEnum> get values =>
      _$decideLibraryFineAppealDtoDecisionEnumValues;
  static DecideLibraryFineAppealDtoDecisionEnum valueOf(String name) =>
      _$decideLibraryFineAppealDtoDecisionEnumValueOf(name);
}
