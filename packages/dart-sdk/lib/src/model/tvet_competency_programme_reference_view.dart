//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_programme_reference_view.g.dart';

/// TvetCompetencyProgrammeReferenceView
///
/// Properties:
/// * [id]
/// * [programId]
/// * [unitVersionId]
/// * [unitKey]
/// * [createdAt]
/// * [requestDigest] - SHA-256 digest of the request the intent was first used for
@BuiltValue()
abstract class TvetCompetencyProgrammeReferenceView
    implements
        Built<
          TvetCompetencyProgrammeReferenceView,
          TvetCompetencyProgrammeReferenceViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'program_id')
  String get programId;

  @BuiltValueField(wireName: r'unit_version_id')
  String get unitVersionId;

  @BuiltValueField(wireName: r'unit_key')
  String get unitKey;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// SHA-256 digest of the request the intent was first used for
  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  TvetCompetencyProgrammeReferenceView._();

  factory TvetCompetencyProgrammeReferenceView([
    void updates(TvetCompetencyProgrammeReferenceViewBuilder b),
  ]) = _$TvetCompetencyProgrammeReferenceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyProgrammeReferenceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyProgrammeReferenceView> get serializer =>
      _$TvetCompetencyProgrammeReferenceViewSerializer();
}

class _$TvetCompetencyProgrammeReferenceViewSerializer
    implements PrimitiveSerializer<TvetCompetencyProgrammeReferenceView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyProgrammeReferenceView,
    _$TvetCompetencyProgrammeReferenceView,
  ];

  @override
  final String wireName = r'TvetCompetencyProgrammeReferenceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyProgrammeReferenceView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'program_id';
    yield serializers.serialize(
      object.programId,
      specifiedType: const FullType(String),
    );
    yield r'unit_version_id';
    yield serializers.serialize(
      object.unitVersionId,
      specifiedType: const FullType(String),
    );
    yield r'unit_key';
    yield serializers.serialize(
      object.unitKey,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'request_digest';
    yield serializers.serialize(
      object.requestDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyProgrammeReferenceView object, {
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
    required TvetCompetencyProgrammeReferenceViewBuilder result,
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
        case r'program_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programId = valueDes;
          break;
        case r'unit_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.unitVersionId = valueDes;
          break;
        case r'unit_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.unitKey = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'request_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.requestDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyProgrammeReferenceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyProgrammeReferenceViewBuilder();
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
