//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/security_incident_typed_reference_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_incident_evidence_version_view.g.dart';

/// SecurityIncidentEvidenceVersionView
///
/// Properties:
/// * [version]
/// * [description]
/// * [personsInvolved]
/// * [witnesses]
/// * [typedReferences]
/// * [reason]
/// * [createdAt]
@BuiltValue()
abstract class SecurityIncidentEvidenceVersionView
    implements
        Built<
          SecurityIncidentEvidenceVersionView,
          SecurityIncidentEvidenceVersionViewBuilder
        > {
  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'description')
  String get description;

  @BuiltValueField(wireName: r'persons_involved')
  BuiltList<String> get personsInvolved;

  @BuiltValueField(wireName: r'witnesses')
  BuiltList<String> get witnesses;

  @BuiltValueField(wireName: r'typed_references')
  BuiltList<SecurityIncidentTypedReferenceView> get typedReferences;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  SecurityIncidentEvidenceVersionView._();

  factory SecurityIncidentEvidenceVersionView([
    void updates(SecurityIncidentEvidenceVersionViewBuilder b),
  ]) = _$SecurityIncidentEvidenceVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityIncidentEvidenceVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityIncidentEvidenceVersionView> get serializer =>
      _$SecurityIncidentEvidenceVersionViewSerializer();
}

class _$SecurityIncidentEvidenceVersionViewSerializer
    implements PrimitiveSerializer<SecurityIncidentEvidenceVersionView> {
  @override
  final Iterable<Type> types = const [
    SecurityIncidentEvidenceVersionView,
    _$SecurityIncidentEvidenceVersionView,
  ];

  @override
  final String wireName = r'SecurityIncidentEvidenceVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityIncidentEvidenceVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    yield r'persons_involved';
    yield serializers.serialize(
      object.personsInvolved,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'witnesses';
    yield serializers.serialize(
      object.witnesses,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'typed_references';
    yield serializers.serialize(
      object.typedReferences,
      specifiedType: const FullType(BuiltList, [
        FullType(SecurityIncidentTypedReferenceView),
      ]),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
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
    SecurityIncidentEvidenceVersionView object, {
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
    required SecurityIncidentEvidenceVersionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'persons_involved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.personsInvolved.replace(valueDes);
          break;
        case r'witnesses':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.witnesses.replace(valueDes);
          break;
        case r'typed_references':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SecurityIncidentTypedReferenceView),
                    ]),
                  )
                  as BuiltList<SecurityIncidentTypedReferenceView>;
          result.typedReferences.replace(valueDes);
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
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
  SecurityIncidentEvidenceVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityIncidentEvidenceVersionViewBuilder();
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
