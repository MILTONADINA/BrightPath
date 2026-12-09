//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'decide_fine_appeal_dto.g.dart';

/// DecideFineAppealDto
///
/// Properties:
/// * [outcome]
/// * [reason] - Reasoned decision
/// * [intentId] - Client intent ID (FR-003)
@BuiltValue()
abstract class DecideFineAppealDto
    implements Built<DecideFineAppealDto, DecideFineAppealDtoBuilder> {
  @BuiltValueField(wireName: r'outcome')
  DecideFineAppealDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  upheld,  reversed,  };

  /// Reasoned decision
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client intent ID (FR-003)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DecideFineAppealDto._();

  factory DecideFineAppealDto([void updates(DecideFineAppealDtoBuilder b)]) =
      _$DecideFineAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DecideFineAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DecideFineAppealDto> get serializer =>
      _$DecideFineAppealDtoSerializer();
}

class _$DecideFineAppealDtoSerializer
    implements PrimitiveSerializer<DecideFineAppealDto> {
  @override
  final Iterable<Type> types = const [
    DecideFineAppealDto,
    _$DecideFineAppealDto,
  ];

  @override
  final String wireName = r'DecideFineAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DecideFineAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(DecideFineAppealDtoOutcomeEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DecideFineAppealDto object, {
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
    required DecideFineAppealDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DecideFineAppealDtoOutcomeEnum,
                    ),
                  )
                  as DecideFineAppealDtoOutcomeEnum;
          result.outcome = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DecideFineAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DecideFineAppealDtoBuilder();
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

class DecideFineAppealDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const DecideFineAppealDtoOutcomeEnum upheld =
      _$decideFineAppealDtoOutcomeEnum_upheld;
  @BuiltValueEnumConst(wireName: r'reversed')
  static const DecideFineAppealDtoOutcomeEnum reversed =
      _$decideFineAppealDtoOutcomeEnum_reversed;

  static Serializer<DecideFineAppealDtoOutcomeEnum> get serializer =>
      _$decideFineAppealDtoOutcomeEnumSerializer;

  const DecideFineAppealDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<DecideFineAppealDtoOutcomeEnum> get values =>
      _$decideFineAppealDtoOutcomeEnumValues;
  static DecideFineAppealDtoOutcomeEnum valueOf(String name) =>
      _$decideFineAppealDtoOutcomeEnumValueOf(name);
}
