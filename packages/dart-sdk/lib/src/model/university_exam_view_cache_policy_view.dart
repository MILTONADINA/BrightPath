//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_view_cache_policy_view.g.dart';

/// UniversityExamViewCachePolicyView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [viewKey]
/// * [policyVersion]
/// * [cacheEnabled]
/// * [maxStaleSeconds]
/// * [maxExposureSeconds]
/// * [recordedBy]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamViewCachePolicyView
    implements
        Built<
          UniversityExamViewCachePolicyView,
          UniversityExamViewCachePolicyViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'view_key')
  String get viewKey;

  @BuiltValueField(wireName: r'policy_version')
  int get policyVersion;

  @BuiltValueField(wireName: r'cache_enabled')
  bool get cacheEnabled;

  @BuiltValueField(wireName: r'max_stale_seconds')
  int get maxStaleSeconds;

  @BuiltValueField(wireName: r'max_exposure_seconds')
  int get maxExposureSeconds;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamViewCachePolicyView._();

  factory UniversityExamViewCachePolicyView([
    void updates(UniversityExamViewCachePolicyViewBuilder b),
  ]) = _$UniversityExamViewCachePolicyView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamViewCachePolicyViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamViewCachePolicyView> get serializer =>
      _$UniversityExamViewCachePolicyViewSerializer();
}

class _$UniversityExamViewCachePolicyViewSerializer
    implements PrimitiveSerializer<UniversityExamViewCachePolicyView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamViewCachePolicyView,
    _$UniversityExamViewCachePolicyView,
  ];

  @override
  final String wireName = r'UniversityExamViewCachePolicyView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamViewCachePolicyView object, {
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
    yield r'view_key';
    yield serializers.serialize(
      object.viewKey,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(int),
    );
    yield r'cache_enabled';
    yield serializers.serialize(
      object.cacheEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'max_stale_seconds';
    yield serializers.serialize(
      object.maxStaleSeconds,
      specifiedType: const FullType(int),
    );
    yield r'max_exposure_seconds';
    yield serializers.serialize(
      object.maxExposureSeconds,
      specifiedType: const FullType(int),
    );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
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
    UniversityExamViewCachePolicyView object, {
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
    required UniversityExamViewCachePolicyViewBuilder result,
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
        case r'view_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.viewKey = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.policyVersion = valueDes;
          break;
        case r'cache_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.cacheEnabled = valueDes;
          break;
        case r'max_stale_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.maxStaleSeconds = valueDes;
          break;
        case r'max_exposure_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.maxExposureSeconds = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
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
  UniversityExamViewCachePolicyView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamViewCachePolicyViewBuilder();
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
