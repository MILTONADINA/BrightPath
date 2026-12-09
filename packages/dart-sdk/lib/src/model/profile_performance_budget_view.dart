//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'profile_performance_budget_view.g.dart';

/// ProfilePerformanceBudgetView
///
/// Properties:
/// * [id]
/// * [profileKey]
/// * [metric]
/// * [value] - Exact decimal string
/// * [unit]
/// * [percentile]
/// * [sampleSize]
/// * [requestDigest]
/// * [createdAt]
@BuiltValue()
abstract class ProfilePerformanceBudgetView
    implements
        Built<
          ProfilePerformanceBudgetView,
          ProfilePerformanceBudgetViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'profile_key')
  String get profileKey;

  @BuiltValueField(wireName: r'metric')
  String get metric;

  /// Exact decimal string
  @BuiltValueField(wireName: r'value')
  String get value;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'percentile')
  int get percentile;

  @BuiltValueField(wireName: r'sample_size')
  int get sampleSize;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ProfilePerformanceBudgetView._();

  factory ProfilePerformanceBudgetView([
    void updates(ProfilePerformanceBudgetViewBuilder b),
  ]) = _$ProfilePerformanceBudgetView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProfilePerformanceBudgetViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProfilePerformanceBudgetView> get serializer =>
      _$ProfilePerformanceBudgetViewSerializer();
}

class _$ProfilePerformanceBudgetViewSerializer
    implements PrimitiveSerializer<ProfilePerformanceBudgetView> {
  @override
  final Iterable<Type> types = const [
    ProfilePerformanceBudgetView,
    _$ProfilePerformanceBudgetView,
  ];

  @override
  final String wireName = r'ProfilePerformanceBudgetView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProfilePerformanceBudgetView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'profile_key';
    yield serializers.serialize(
      object.profileKey,
      specifiedType: const FullType(String),
    );
    yield r'metric';
    yield serializers.serialize(
      object.metric,
      specifiedType: const FullType(String),
    );
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
    yield r'percentile';
    yield serializers.serialize(
      object.percentile,
      specifiedType: const FullType(int),
    );
    yield r'sample_size';
    yield serializers.serialize(
      object.sampleSize,
      specifiedType: const FullType(int),
    );
    yield r'request_digest';
    yield serializers.serialize(
      object.requestDigest,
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
    ProfilePerformanceBudgetView object, {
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
    required ProfilePerformanceBudgetViewBuilder result,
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
        case r'profile_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileKey = valueDes;
          break;
        case r'metric':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.metric = valueDes;
          break;
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.value = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unit = valueDes;
          break;
        case r'percentile':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.percentile = valueDes;
          break;
        case r'sample_size':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.sampleSize = valueDes;
          break;
        case r'request_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestDigest = valueDes;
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
  ProfilePerformanceBudgetView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProfilePerformanceBudgetViewBuilder();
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
