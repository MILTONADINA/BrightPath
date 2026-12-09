//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_manifest_transition_view.g.dart';

/// ReleaseManifestTransitionView
///
/// Properties:
/// * [id]
/// * [manifestId]
/// * [fromState]
/// * [toState]
/// * [requestDigest]
/// * [createdAt]
@BuiltValue()
abstract class ReleaseManifestTransitionView
    implements
        Built<
          ReleaseManifestTransitionView,
          ReleaseManifestTransitionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'manifest_id')
  String get manifestId;

  @BuiltValueField(wireName: r'from_state')
  String? get fromState;

  @BuiltValueField(wireName: r'to_state')
  String get toState;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ReleaseManifestTransitionView._();

  factory ReleaseManifestTransitionView([
    void updates(ReleaseManifestTransitionViewBuilder b),
  ]) = _$ReleaseManifestTransitionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseManifestTransitionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseManifestTransitionView> get serializer =>
      _$ReleaseManifestTransitionViewSerializer();
}

class _$ReleaseManifestTransitionViewSerializer
    implements PrimitiveSerializer<ReleaseManifestTransitionView> {
  @override
  final Iterable<Type> types = const [
    ReleaseManifestTransitionView,
    _$ReleaseManifestTransitionView,
  ];

  @override
  final String wireName = r'ReleaseManifestTransitionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseManifestTransitionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'manifest_id';
    yield serializers.serialize(
      object.manifestId,
      specifiedType: const FullType(String),
    );
    yield r'from_state';
    yield object.fromState == null
        ? null
        : serializers.serialize(
            object.fromState,
            specifiedType: const FullType.nullable(String),
          );
    yield r'to_state';
    yield serializers.serialize(
      object.toState,
      specifiedType: const FullType(String),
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
    ReleaseManifestTransitionView object, {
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
    required ReleaseManifestTransitionViewBuilder result,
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
        case r'manifest_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.manifestId = valueDes;
          break;
        case r'from_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fromState = valueDes;
          break;
        case r'to_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toState = valueDes;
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
  ReleaseManifestTransitionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseManifestTransitionViewBuilder();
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
