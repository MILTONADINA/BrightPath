//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_governed_request_view.g.dart';

/// TvetGovernedRequestView
///
/// Properties:
/// * [id]
/// * [family]
/// * [authorId]
/// * [payload]
/// * [decision]
/// * [reviewId]
/// * [reviewerId]
/// * [reviewReason]
/// * [reviewEvidenceRef]
/// * [reviewedAt]
@BuiltValue()
abstract class TvetGovernedRequestView
    implements Built<TvetGovernedRequestView, TvetGovernedRequestViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'family')
  String get family;

  @BuiltValueField(wireName: r'author_id')
  String get authorId;

  @BuiltValueField(wireName: r'payload')
  BuiltMap<String, JsonObject?> get payload;

  @BuiltValueField(wireName: r'decision')
  String? get decision;

  @BuiltValueField(wireName: r'review_id')
  String? get reviewId;

  @BuiltValueField(wireName: r'reviewer_id')
  String? get reviewerId;

  @BuiltValueField(wireName: r'review_reason')
  String? get reviewReason;

  @BuiltValueField(wireName: r'review_evidence_ref')
  String? get reviewEvidenceRef;

  @BuiltValueField(wireName: r'reviewed_at')
  DateTime? get reviewedAt;

  TvetGovernedRequestView._();

  factory TvetGovernedRequestView(
          [void updates(TvetGovernedRequestViewBuilder b)]) =
      _$TvetGovernedRequestView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetGovernedRequestViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetGovernedRequestView> get serializer =>
      _$TvetGovernedRequestViewSerializer();
}

class _$TvetGovernedRequestViewSerializer
    implements PrimitiveSerializer<TvetGovernedRequestView> {
  @override
  final Iterable<Type> types = const [
    TvetGovernedRequestView,
    _$TvetGovernedRequestView
  ];

  @override
  final String wireName = r'TvetGovernedRequestView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetGovernedRequestView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(String),
    );
    yield r'author_id';
    yield serializers.serialize(
      object.authorId,
      specifiedType: const FullType(String),
    );
    yield r'payload';
    yield serializers.serialize(
      object.payload,
      specifiedType: const FullType(
          BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
    );
    yield r'decision';
    yield object.decision == null
        ? null
        : serializers.serialize(
            object.decision,
            specifiedType: const FullType.nullable(String),
          );
    yield r'review_id';
    yield object.reviewId == null
        ? null
        : serializers.serialize(
            object.reviewId,
            specifiedType: const FullType.nullable(String),
          );
    if (object.reviewerId != null) {
      yield r'reviewer_id';
      yield serializers.serialize(
        object.reviewerId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.reviewReason != null) {
      yield r'review_reason';
      yield serializers.serialize(
        object.reviewReason,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.reviewEvidenceRef != null) {
      yield r'review_evidence_ref';
      yield serializers.serialize(
        object.reviewEvidenceRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.reviewedAt != null) {
      yield r'reviewed_at';
      yield serializers.serialize(
        object.reviewedAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetGovernedRequestView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required TvetGovernedRequestViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.family = valueDes;
          break;
        case r'author_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.authorId = valueDes;
          break;
        case r'payload':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>;
          result.payload.replace(valueDes);
          break;
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.decision = valueDes;
          break;
        case r'review_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.reviewId = valueDes;
          break;
        case r'reviewer_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.reviewerId = valueDes;
          break;
        case r'review_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.reviewReason = valueDes;
          break;
        case r'review_evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.reviewEvidenceRef = valueDes;
          break;
        case r'reviewed_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.reviewedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetGovernedRequestView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetGovernedRequestViewBuilder();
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
