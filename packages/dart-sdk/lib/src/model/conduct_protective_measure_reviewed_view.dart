//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_protective_measure_reviewed_view.g.dart';

/// ConductProtectiveMeasureReviewedView
///
/// Properties:
/// * [id]
/// * [action]
/// * [safetyAuthorityId]
/// * [createdAt]
/// * [reviewBy]
/// * [expiresAt]
/// * [status]
/// * [lastReviewDecision] - Decision of the latest independent review, if any
@BuiltValue()
abstract class ConductProtectiveMeasureReviewedView
    implements
        Built<
          ConductProtectiveMeasureReviewedView,
          ConductProtectiveMeasureReviewedViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'action')
  String get action;

  @BuiltValueField(wireName: r'safety_authority_id')
  String get safetyAuthorityId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'review_by')
  DateTime get reviewBy;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'status')
  ConductProtectiveMeasureReviewedViewStatusEnum get status;
  // enum statusEnum {  active,  review_overdue,  expired,  ended,  };

  /// Decision of the latest independent review, if any
  @BuiltValueField(wireName: r'last_review_decision')
  ConductProtectiveMeasureReviewedViewLastReviewDecisionEnum?
  get lastReviewDecision;
  // enum lastReviewDecisionEnum {  continue,  extend,  end,  };

  ConductProtectiveMeasureReviewedView._();

  factory ConductProtectiveMeasureReviewedView([
    void updates(ConductProtectiveMeasureReviewedViewBuilder b),
  ]) = _$ConductProtectiveMeasureReviewedView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductProtectiveMeasureReviewedViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductProtectiveMeasureReviewedView> get serializer =>
      _$ConductProtectiveMeasureReviewedViewSerializer();
}

class _$ConductProtectiveMeasureReviewedViewSerializer
    implements PrimitiveSerializer<ConductProtectiveMeasureReviewedView> {
  @override
  final Iterable<Type> types = const [
    ConductProtectiveMeasureReviewedView,
    _$ConductProtectiveMeasureReviewedView,
  ];

  @override
  final String wireName = r'ConductProtectiveMeasureReviewedView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductProtectiveMeasureReviewedView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(String),
    );
    yield r'safety_authority_id';
    yield serializers.serialize(
      object.safetyAuthorityId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'review_by';
    yield serializers.serialize(
      object.reviewBy,
      specifiedType: const FullType(DateTime),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        ConductProtectiveMeasureReviewedViewStatusEnum,
      ),
    );
    yield r'last_review_decision';
    yield object.lastReviewDecision == null
        ? null
        : serializers.serialize(
            object.lastReviewDecision,
            specifiedType: const FullType.nullable(
              ConductProtectiveMeasureReviewedViewLastReviewDecisionEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductProtectiveMeasureReviewedView object, {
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
    required ConductProtectiveMeasureReviewedViewBuilder result,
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
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.action = valueDes;
          break;
        case r'safety_authority_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.safetyAuthorityId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'review_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.reviewBy = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConductProtectiveMeasureReviewedViewStatusEnum,
                    ),
                  )
                  as ConductProtectiveMeasureReviewedViewStatusEnum;
          result.status = valueDes;
          break;
        case r'last_review_decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      ConductProtectiveMeasureReviewedViewLastReviewDecisionEnum,
                    ),
                  )
                  as ConductProtectiveMeasureReviewedViewLastReviewDecisionEnum?;
          if (valueDes == null) continue;
          result.lastReviewDecision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductProtectiveMeasureReviewedView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductProtectiveMeasureReviewedViewBuilder();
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

class ConductProtectiveMeasureReviewedViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const ConductProtectiveMeasureReviewedViewStatusEnum active =
      _$conductProtectiveMeasureReviewedViewStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'review_overdue')
  static const ConductProtectiveMeasureReviewedViewStatusEnum reviewOverdue =
      _$conductProtectiveMeasureReviewedViewStatusEnum_reviewOverdue;
  @BuiltValueEnumConst(wireName: r'expired')
  static const ConductProtectiveMeasureReviewedViewStatusEnum expired =
      _$conductProtectiveMeasureReviewedViewStatusEnum_expired;
  @BuiltValueEnumConst(wireName: r'ended')
  static const ConductProtectiveMeasureReviewedViewStatusEnum ended =
      _$conductProtectiveMeasureReviewedViewStatusEnum_ended;

  static Serializer<ConductProtectiveMeasureReviewedViewStatusEnum>
  get serializer => _$conductProtectiveMeasureReviewedViewStatusEnumSerializer;

  const ConductProtectiveMeasureReviewedViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<ConductProtectiveMeasureReviewedViewStatusEnum> get values =>
      _$conductProtectiveMeasureReviewedViewStatusEnumValues;
  static ConductProtectiveMeasureReviewedViewStatusEnum valueOf(String name) =>
      _$conductProtectiveMeasureReviewedViewStatusEnumValueOf(name);
}

class ConductProtectiveMeasureReviewedViewLastReviewDecisionEnum
    extends EnumClass {
  /// Decision of the latest independent review, if any
  @BuiltValueEnumConst(wireName: r'continue')
  static const ConductProtectiveMeasureReviewedViewLastReviewDecisionEnum
  continue_ =
      _$conductProtectiveMeasureReviewedViewLastReviewDecisionEnum_continue_;

  /// Decision of the latest independent review, if any
  @BuiltValueEnumConst(wireName: r'extend')
  static const ConductProtectiveMeasureReviewedViewLastReviewDecisionEnum
  extend = _$conductProtectiveMeasureReviewedViewLastReviewDecisionEnum_extend;

  /// Decision of the latest independent review, if any
  @BuiltValueEnumConst(wireName: r'end')
  static const ConductProtectiveMeasureReviewedViewLastReviewDecisionEnum end =
      _$conductProtectiveMeasureReviewedViewLastReviewDecisionEnum_end;

  static Serializer<ConductProtectiveMeasureReviewedViewLastReviewDecisionEnum>
  get serializer =>
      _$conductProtectiveMeasureReviewedViewLastReviewDecisionEnumSerializer;

  const ConductProtectiveMeasureReviewedViewLastReviewDecisionEnum._(
    String name,
  ) : super(name);

  static BuiltSet<ConductProtectiveMeasureReviewedViewLastReviewDecisionEnum>
  get values =>
      _$conductProtectiveMeasureReviewedViewLastReviewDecisionEnumValues;
  static ConductProtectiveMeasureReviewedViewLastReviewDecisionEnum valueOf(
    String name,
  ) =>
      _$conductProtectiveMeasureReviewedViewLastReviewDecisionEnumValueOf(name);
}
