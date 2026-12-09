//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_placement_policy_version_view.g.dart';

/// BoardingPlacementPolicyVersionView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [version]
/// * [inclusivePlacementReview]
/// * [safeguardingReviewRequired]
/// * [configuredBy]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class BoardingPlacementPolicyVersionView
    implements
        Built<
          BoardingPlacementPolicyVersionView,
          BoardingPlacementPolicyVersionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'inclusive_placement_review')
  bool get inclusivePlacementReview;

  @BuiltValueField(wireName: r'safeguarding_review_required')
  bool get safeguardingReviewRequired;

  @BuiltValueField(wireName: r'configured_by')
  String get configuredBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  BoardingPlacementPolicyVersionView._();

  factory BoardingPlacementPolicyVersionView([
    void updates(BoardingPlacementPolicyVersionViewBuilder b),
  ]) = _$BoardingPlacementPolicyVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingPlacementPolicyVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingPlacementPolicyVersionView> get serializer =>
      _$BoardingPlacementPolicyVersionViewSerializer();
}

class _$BoardingPlacementPolicyVersionViewSerializer
    implements PrimitiveSerializer<BoardingPlacementPolicyVersionView> {
  @override
  final Iterable<Type> types = const [
    BoardingPlacementPolicyVersionView,
    _$BoardingPlacementPolicyVersionView,
  ];

  @override
  final String wireName = r'BoardingPlacementPolicyVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingPlacementPolicyVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'inclusive_placement_review';
    yield serializers.serialize(
      object.inclusivePlacementReview,
      specifiedType: const FullType(bool),
    );
    yield r'safeguarding_review_required';
    yield serializers.serialize(
      object.safeguardingReviewRequired,
      specifiedType: const FullType(bool),
    );
    yield r'configured_by';
    yield serializers.serialize(
      object.configuredBy,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingPlacementPolicyVersionView object, {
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
    required BoardingPlacementPolicyVersionViewBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'inclusive_placement_review':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.inclusivePlacementReview = valueDes;
          break;
        case r'safeguarding_review_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.safeguardingReviewRequired = valueDes;
          break;
        case r'configured_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.configuredBy = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingPlacementPolicyVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingPlacementPolicyVersionViewBuilder();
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
