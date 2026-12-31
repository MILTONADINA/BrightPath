//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_evidence_published_view.g.dart';

/// AlumniEvidencePublishedView
///
/// Properties:
/// * [versionId]
/// * [version]
/// * [state]
/// * [replayed]
@BuiltValue()
abstract class AlumniEvidencePublishedView
    implements
        Built<AlumniEvidencePublishedView, AlumniEvidencePublishedViewBuilder> {
  @BuiltValueField(wireName: r'version_id')
  String get versionId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AlumniEvidencePublishedView._();

  factory AlumniEvidencePublishedView(
          [void updates(AlumniEvidencePublishedViewBuilder b)]) =
      _$AlumniEvidencePublishedView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEvidencePublishedViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEvidencePublishedView> get serializer =>
      _$AlumniEvidencePublishedViewSerializer();
}

class _$AlumniEvidencePublishedViewSerializer
    implements PrimitiveSerializer<AlumniEvidencePublishedView> {
  @override
  final Iterable<Type> types = const [
    AlumniEvidencePublishedView,
    _$AlumniEvidencePublishedView
  ];

  @override
  final String wireName = r'AlumniEvidencePublishedView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEvidencePublishedView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version_id';
    yield serializers.serialize(
      object.versionId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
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
    AlumniEvidencePublishedView object, {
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
    required AlumniEvidencePublishedViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.versionId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.state = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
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
  AlumniEvidencePublishedView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEvidencePublishedViewBuilder();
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
