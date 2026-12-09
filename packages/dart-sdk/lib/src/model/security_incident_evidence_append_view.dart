//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_incident_evidence_append_view.g.dart';

/// SecurityIncidentEvidenceAppendView
///
/// Properties:
/// * [incidentId]
/// * [version]
@BuiltValue()
abstract class SecurityIncidentEvidenceAppendView
    implements
        Built<
          SecurityIncidentEvidenceAppendView,
          SecurityIncidentEvidenceAppendViewBuilder
        > {
  @BuiltValueField(wireName: r'incident_id')
  String get incidentId;

  @BuiltValueField(wireName: r'version')
  int get version;

  SecurityIncidentEvidenceAppendView._();

  factory SecurityIncidentEvidenceAppendView([
    void updates(SecurityIncidentEvidenceAppendViewBuilder b),
  ]) = _$SecurityIncidentEvidenceAppendView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityIncidentEvidenceAppendViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityIncidentEvidenceAppendView> get serializer =>
      _$SecurityIncidentEvidenceAppendViewSerializer();
}

class _$SecurityIncidentEvidenceAppendViewSerializer
    implements PrimitiveSerializer<SecurityIncidentEvidenceAppendView> {
  @override
  final Iterable<Type> types = const [
    SecurityIncidentEvidenceAppendView,
    _$SecurityIncidentEvidenceAppendView,
  ];

  @override
  final String wireName = r'SecurityIncidentEvidenceAppendView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityIncidentEvidenceAppendView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'incident_id';
    yield serializers.serialize(
      object.incidentId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityIncidentEvidenceAppendView object, {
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
    required SecurityIncidentEvidenceAppendViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'incident_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityIncidentEvidenceAppendView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityIncidentEvidenceAppendViewBuilder();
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
