//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publication_record_item_dto.g.dart';

/// PublicationRecordItemDto
///
/// Properties:
/// * [deadlinePolicyRef]
/// * [termsVersion]
/// * [allowedEvidencePurposes]
/// * [programmeId]
/// * [periodId]
/// * [capacity]
/// * [id]
/// * [organizationId]
/// * [kind]
/// * [authoredBy]
/// * [intentId]
/// * [createdAt]
/// * [own] - The caller authored it and cannot publish it
/// * [currentVersion] - Latest published version of this scope: publish on it
@BuiltValue()
abstract class PublicationRecordItemDto
    implements
        Built<PublicationRecordItemDto, PublicationRecordItemDtoBuilder> {
  @BuiltValueField(wireName: r'deadline_policy_ref')
  String? get deadlinePolicyRef;

  @BuiltValueField(wireName: r'terms_version')
  String? get termsVersion;

  @BuiltValueField(wireName: r'allowed_evidence_purposes')
  BuiltList<String>? get allowedEvidencePurposes;

  @BuiltValueField(wireName: r'programme_id')
  String? get programmeId;

  @BuiltValueField(wireName: r'period_id')
  String? get periodId;

  @BuiltValueField(wireName: r'capacity')
  int? get capacity;

  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'authored_by')
  String get authoredBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// The caller authored it and cannot publish it
  @BuiltValueField(wireName: r'own')
  bool get own;

  /// Latest published version of this scope: publish on it
  @BuiltValueField(wireName: r'current_version')
  int get currentVersion;

  PublicationRecordItemDto._();

  factory PublicationRecordItemDto(
          [void updates(PublicationRecordItemDtoBuilder b)]) =
      _$PublicationRecordItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublicationRecordItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublicationRecordItemDto> get serializer =>
      _$PublicationRecordItemDtoSerializer();
}

class _$PublicationRecordItemDtoSerializer
    implements PrimitiveSerializer<PublicationRecordItemDto> {
  @override
  final Iterable<Type> types = const [
    PublicationRecordItemDto,
    _$PublicationRecordItemDto
  ];

  @override
  final String wireName = r'PublicationRecordItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublicationRecordItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.deadlinePolicyRef != null) {
      yield r'deadline_policy_ref';
      yield serializers.serialize(
        object.deadlinePolicyRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.termsVersion != null) {
      yield r'terms_version';
      yield serializers.serialize(
        object.termsVersion,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.allowedEvidencePurposes != null) {
      yield r'allowed_evidence_purposes';
      yield serializers.serialize(
        object.allowedEvidencePurposes,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.programmeId != null) {
      yield r'programme_id';
      yield serializers.serialize(
        object.programmeId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.periodId != null) {
      yield r'period_id';
      yield serializers.serialize(
        object.periodId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.capacity != null) {
      yield r'capacity';
      yield serializers.serialize(
        object.capacity,
        specifiedType: const FullType.nullable(int),
      );
    }
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'authored_by';
    yield serializers.serialize(
      object.authoredBy,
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
    yield r'own';
    yield serializers.serialize(
      object.own,
      specifiedType: const FullType(bool),
    );
    yield r'current_version';
    yield serializers.serialize(
      object.currentVersion,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublicationRecordItemDto object, {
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
    required PublicationRecordItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'deadline_policy_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.deadlinePolicyRef = valueDes;
          break;
        case r'terms_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.termsVersion = valueDes;
          break;
        case r'allowed_evidence_purposes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.allowedEvidencePurposes.replace(valueDes);
          break;
        case r'programme_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.programmeId = valueDes;
          break;
        case r'period_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.periodId = valueDes;
          break;
        case r'capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(int),
          ) as int?;
          if (valueDes == null) continue;
          result.capacity = valueDes;
          break;
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.kind = valueDes;
          break;
        case r'authored_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.authoredBy = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'own':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.own = valueDes;
          break;
        case r'current_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.currentVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublicationRecordItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublicationRecordItemDtoBuilder();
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
