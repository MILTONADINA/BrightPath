//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_evidence_version_view.g.dart';

/// AlumniEvidenceVersionView
///
/// Properties:
/// * [versionId]
/// * [submissionId]
/// * [version]
/// * [supersedesVersionId]
/// * [policyVersionRef]
/// * [asOf]
/// * [expiresAt]
/// * [state]
/// * [data]
/// * [subjectKey]
@BuiltValue()
abstract class AlumniEvidenceVersionView
    implements
        Built<AlumniEvidenceVersionView, AlumniEvidenceVersionViewBuilder> {
  @BuiltValueField(wireName: r'version_id')
  String get versionId;

  @BuiltValueField(wireName: r'submission_id')
  String get submissionId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'supersedes_version_id')
  String? get supersedesVersionId;

  @BuiltValueField(wireName: r'policy_version_ref')
  String get policyVersionRef;

  @BuiltValueField(wireName: r'as_of')
  DateTime get asOf;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'data')
  BuiltMap<String, JsonObject?>? get data;

  @BuiltValueField(wireName: r'subject_key')
  String get subjectKey;

  AlumniEvidenceVersionView._();

  factory AlumniEvidenceVersionView(
          [void updates(AlumniEvidenceVersionViewBuilder b)]) =
      _$AlumniEvidenceVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEvidenceVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEvidenceVersionView> get serializer =>
      _$AlumniEvidenceVersionViewSerializer();
}

class _$AlumniEvidenceVersionViewSerializer
    implements PrimitiveSerializer<AlumniEvidenceVersionView> {
  @override
  final Iterable<Type> types = const [
    AlumniEvidenceVersionView,
    _$AlumniEvidenceVersionView
  ];

  @override
  final String wireName = r'AlumniEvidenceVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEvidenceVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version_id';
    yield serializers.serialize(
      object.versionId,
      specifiedType: const FullType(String),
    );
    yield r'submission_id';
    yield serializers.serialize(
      object.submissionId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'supersedes_version_id';
    yield object.supersedesVersionId == null
        ? null
        : serializers.serialize(
            object.supersedesVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'policy_version_ref';
    yield serializers.serialize(
      object.policyVersionRef,
      specifiedType: const FullType(String),
    );
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(DateTime),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'data';
    yield object.data == null
        ? null
        : serializers.serialize(
            object.data,
            specifiedType: const FullType.nullable(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          );
    yield r'subject_key';
    yield serializers.serialize(
      object.subjectKey,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEvidenceVersionView object, {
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
    required AlumniEvidenceVersionViewBuilder result,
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
        case r'submission_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.submissionId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'supersedes_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.supersedesVersionId = valueDes;
          break;
        case r'policy_version_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyVersionRef = valueDes;
          break;
        case r'as_of':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.asOf = valueDes;
          break;
        case r'expires_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.state = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.data.replace(valueDes);
          break;
        case r'subject_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectKey = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEvidenceVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEvidenceVersionViewBuilder();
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
