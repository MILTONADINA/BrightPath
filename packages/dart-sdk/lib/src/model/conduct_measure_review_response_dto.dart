//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_measure_review_response_dto.g.dart';

/// ConductMeasureReviewResponseDto
///
/// Properties:
/// * [id]
/// * [measureId]
/// * [decision]
/// * [reasonCode]
/// * [newReviewBy]
/// * [newExpiresAt]
/// * [reviewerId]
/// * [reviewedAt]
/// * [replayed] - True when this call replayed an earlier review
@BuiltValue()
abstract class ConductMeasureReviewResponseDto
    implements
        Built<
          ConductMeasureReviewResponseDto,
          ConductMeasureReviewResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'measure_id')
  String get measureId;

  @BuiltValueField(wireName: r'decision')
  ConductMeasureReviewResponseDtoDecisionEnum get decision;
  // enum decisionEnum {  continue,  extend,  end,  };

  @BuiltValueField(wireName: r'reason_code')
  String get reasonCode;

  @BuiltValueField(wireName: r'new_review_by')
  DateTime? get newReviewBy;

  @BuiltValueField(wireName: r'new_expires_at')
  DateTime? get newExpiresAt;

  @BuiltValueField(wireName: r'reviewer_id')
  String get reviewerId;

  @BuiltValueField(wireName: r'reviewed_at')
  DateTime get reviewedAt;

  /// True when this call replayed an earlier review
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ConductMeasureReviewResponseDto._();

  factory ConductMeasureReviewResponseDto([
    void updates(ConductMeasureReviewResponseDtoBuilder b),
  ]) = _$ConductMeasureReviewResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductMeasureReviewResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductMeasureReviewResponseDto> get serializer =>
      _$ConductMeasureReviewResponseDtoSerializer();
}

class _$ConductMeasureReviewResponseDtoSerializer
    implements PrimitiveSerializer<ConductMeasureReviewResponseDto> {
  @override
  final Iterable<Type> types = const [
    ConductMeasureReviewResponseDto,
    _$ConductMeasureReviewResponseDto,
  ];

  @override
  final String wireName = r'ConductMeasureReviewResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductMeasureReviewResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'measure_id';
    yield serializers.serialize(
      object.measureId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(
        ConductMeasureReviewResponseDtoDecisionEnum,
      ),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(String),
    );
    yield r'new_review_by';
    yield object.newReviewBy == null
        ? null
        : serializers.serialize(
            object.newReviewBy,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'new_expires_at';
    yield object.newExpiresAt == null
        ? null
        : serializers.serialize(
            object.newExpiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'reviewer_id';
    yield serializers.serialize(
      object.reviewerId,
      specifiedType: const FullType(String),
    );
    yield r'reviewed_at';
    yield serializers.serialize(
      object.reviewedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductMeasureReviewResponseDto object, {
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
    required ConductMeasureReviewResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'measure_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.measureId = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConductMeasureReviewResponseDtoDecisionEnum,
                    ),
                  )
                  as ConductMeasureReviewResponseDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonCode = valueDes;
          break;
        case r'new_review_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.newReviewBy = valueDes;
          break;
        case r'new_expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.newExpiresAt = valueDes;
          break;
        case r'reviewer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewerId = valueDes;
          break;
        case r'reviewed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.reviewedAt = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductMeasureReviewResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductMeasureReviewResponseDtoBuilder();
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

class ConductMeasureReviewResponseDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'continue')
  static const ConductMeasureReviewResponseDtoDecisionEnum continue_ =
      _$conductMeasureReviewResponseDtoDecisionEnum_continue_;
  @BuiltValueEnumConst(wireName: r'extend')
  static const ConductMeasureReviewResponseDtoDecisionEnum extend =
      _$conductMeasureReviewResponseDtoDecisionEnum_extend;
  @BuiltValueEnumConst(wireName: r'end')
  static const ConductMeasureReviewResponseDtoDecisionEnum end =
      _$conductMeasureReviewResponseDtoDecisionEnum_end;

  static Serializer<ConductMeasureReviewResponseDtoDecisionEnum>
  get serializer => _$conductMeasureReviewResponseDtoDecisionEnumSerializer;

  const ConductMeasureReviewResponseDtoDecisionEnum._(String name)
    : super(name);

  static BuiltSet<ConductMeasureReviewResponseDtoDecisionEnum> get values =>
      _$conductMeasureReviewResponseDtoDecisionEnumValues;
  static ConductMeasureReviewResponseDtoDecisionEnum valueOf(String name) =>
      _$conductMeasureReviewResponseDtoDecisionEnumValueOf(name);
}
