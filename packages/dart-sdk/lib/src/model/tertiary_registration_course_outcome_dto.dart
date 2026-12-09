//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_registration_course_outcome_dto.g.dart';

/// TertiaryRegistrationCourseOutcomeDto
///
/// Properties:
/// * [offeringId]
/// * [outcome]
/// * [reason] - Typed reason for a not-committed course; null when committed
@BuiltValue()
abstract class TertiaryRegistrationCourseOutcomeDto
    implements
        Built<
          TertiaryRegistrationCourseOutcomeDto,
          TertiaryRegistrationCourseOutcomeDtoBuilder
        > {
  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'outcome')
  TertiaryRegistrationCourseOutcomeDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  committed,  not_committed,  };

  /// Typed reason for a not-committed course; null when committed
  @BuiltValueField(wireName: r'reason')
  TertiaryRegistrationCourseOutcomeDtoReasonEnum? get reason;
  // enum reasonEnum {  capacity_full,  committed_nothing,  };

  TertiaryRegistrationCourseOutcomeDto._();

  factory TertiaryRegistrationCourseOutcomeDto([
    void updates(TertiaryRegistrationCourseOutcomeDtoBuilder b),
  ]) = _$TertiaryRegistrationCourseOutcomeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRegistrationCourseOutcomeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRegistrationCourseOutcomeDto> get serializer =>
      _$TertiaryRegistrationCourseOutcomeDtoSerializer();
}

class _$TertiaryRegistrationCourseOutcomeDtoSerializer
    implements PrimitiveSerializer<TertiaryRegistrationCourseOutcomeDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRegistrationCourseOutcomeDto,
    _$TertiaryRegistrationCourseOutcomeDto,
  ];

  @override
  final String wireName = r'TertiaryRegistrationCourseOutcomeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRegistrationCourseOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        TertiaryRegistrationCourseOutcomeDtoOutcomeEnum,
      ),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(
              TertiaryRegistrationCourseOutcomeDtoReasonEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRegistrationCourseOutcomeDto object, {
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
    required TertiaryRegistrationCourseOutcomeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRegistrationCourseOutcomeDtoOutcomeEnum,
                    ),
                  )
                  as TertiaryRegistrationCourseOutcomeDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TertiaryRegistrationCourseOutcomeDtoReasonEnum,
                    ),
                  )
                  as TertiaryRegistrationCourseOutcomeDtoReasonEnum?;
          if (valueDes == null) continue;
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
  TertiaryRegistrationCourseOutcomeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRegistrationCourseOutcomeDtoBuilder();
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

class TertiaryRegistrationCourseOutcomeDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'committed')
  static const TertiaryRegistrationCourseOutcomeDtoOutcomeEnum committed =
      _$tertiaryRegistrationCourseOutcomeDtoOutcomeEnum_committed;
  @BuiltValueEnumConst(wireName: r'not_committed')
  static const TertiaryRegistrationCourseOutcomeDtoOutcomeEnum notCommitted =
      _$tertiaryRegistrationCourseOutcomeDtoOutcomeEnum_notCommitted;

  static Serializer<TertiaryRegistrationCourseOutcomeDtoOutcomeEnum>
  get serializer => _$tertiaryRegistrationCourseOutcomeDtoOutcomeEnumSerializer;

  const TertiaryRegistrationCourseOutcomeDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryRegistrationCourseOutcomeDtoOutcomeEnum> get values =>
      _$tertiaryRegistrationCourseOutcomeDtoOutcomeEnumValues;
  static TertiaryRegistrationCourseOutcomeDtoOutcomeEnum valueOf(String name) =>
      _$tertiaryRegistrationCourseOutcomeDtoOutcomeEnumValueOf(name);
}

class TertiaryRegistrationCourseOutcomeDtoReasonEnum extends EnumClass {
  /// Typed reason for a not-committed course; null when committed
  @BuiltValueEnumConst(wireName: r'capacity_full')
  static const TertiaryRegistrationCourseOutcomeDtoReasonEnum capacityFull =
      _$tertiaryRegistrationCourseOutcomeDtoReasonEnum_capacityFull;

  /// Typed reason for a not-committed course; null when committed
  @BuiltValueEnumConst(wireName: r'committed_nothing')
  static const TertiaryRegistrationCourseOutcomeDtoReasonEnum committedNothing =
      _$tertiaryRegistrationCourseOutcomeDtoReasonEnum_committedNothing;

  static Serializer<TertiaryRegistrationCourseOutcomeDtoReasonEnum>
  get serializer => _$tertiaryRegistrationCourseOutcomeDtoReasonEnumSerializer;

  const TertiaryRegistrationCourseOutcomeDtoReasonEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryRegistrationCourseOutcomeDtoReasonEnum> get values =>
      _$tertiaryRegistrationCourseOutcomeDtoReasonEnumValues;
  static TertiaryRegistrationCourseOutcomeDtoReasonEnum valueOf(String name) =>
      _$tertiaryRegistrationCourseOutcomeDtoReasonEnumValueOf(name);
}
