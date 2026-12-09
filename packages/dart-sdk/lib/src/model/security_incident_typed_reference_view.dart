//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_incident_typed_reference_view.g.dart';

/// SecurityIncidentTypedReferenceView
///
/// Properties:
/// * [kind]
/// * [reference]
@BuiltValue()
abstract class SecurityIncidentTypedReferenceView
    implements
        Built<
          SecurityIncidentTypedReferenceView,
          SecurityIncidentTypedReferenceViewBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'reference')
  String get reference;

  SecurityIncidentTypedReferenceView._();

  factory SecurityIncidentTypedReferenceView([
    void updates(SecurityIncidentTypedReferenceViewBuilder b),
  ]) = _$SecurityIncidentTypedReferenceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityIncidentTypedReferenceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityIncidentTypedReferenceView> get serializer =>
      _$SecurityIncidentTypedReferenceViewSerializer();
}

class _$SecurityIncidentTypedReferenceViewSerializer
    implements PrimitiveSerializer<SecurityIncidentTypedReferenceView> {
  @override
  final Iterable<Type> types = const [
    SecurityIncidentTypedReferenceView,
    _$SecurityIncidentTypedReferenceView,
  ];

  @override
  final String wireName = r'SecurityIncidentTypedReferenceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityIncidentTypedReferenceView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'reference';
    yield serializers.serialize(
      object.reference,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityIncidentTypedReferenceView object, {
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
    required SecurityIncidentTypedReferenceViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityIncidentTypedReferenceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityIncidentTypedReferenceViewBuilder();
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
