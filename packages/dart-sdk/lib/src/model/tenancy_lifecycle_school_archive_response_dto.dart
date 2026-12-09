//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_school_archive_response_dto.g.dart';

/// TenancyLifecycleSchoolArchiveResponseDto
///
/// Properties:
/// * [id] - Server effect id of the archive
/// * [tenantId]
/// * [organizationId] - Archived leaf organization id
/// * [schoolId] - Its paired school profile id
/// * [reason]
/// * [archivedAt]
/// * [blockedOperations] - The only new operations the archive blocks; every other path, history and recovery stays available
/// * [intentId]
/// * [actorId]
@BuiltValue()
abstract class TenancyLifecycleSchoolArchiveResponseDto
    implements
        Built<
          TenancyLifecycleSchoolArchiveResponseDto,
          TenancyLifecycleSchoolArchiveResponseDtoBuilder
        > {
  /// Server effect id of the archive
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  /// Archived leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Its paired school profile id
  @BuiltValueField(wireName: r'school_id')
  String get schoolId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'archived_at')
  DateTime get archivedAt;

  /// The only new operations the archive blocks; every other path, history and recovery stays available
  @BuiltValueField(wireName: r'blocked_operations')
  BuiltList<String> get blockedOperations;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'actor_id')
  String get actorId;

  TenancyLifecycleSchoolArchiveResponseDto._();

  factory TenancyLifecycleSchoolArchiveResponseDto([
    void updates(TenancyLifecycleSchoolArchiveResponseDtoBuilder b),
  ]) = _$TenancyLifecycleSchoolArchiveResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleSchoolArchiveResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleSchoolArchiveResponseDto> get serializer =>
      _$TenancyLifecycleSchoolArchiveResponseDtoSerializer();
}

class _$TenancyLifecycleSchoolArchiveResponseDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleSchoolArchiveResponseDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleSchoolArchiveResponseDto,
    _$TenancyLifecycleSchoolArchiveResponseDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleSchoolArchiveResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleSchoolArchiveResponseDto object, {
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
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'school_id';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'archived_at';
    yield serializers.serialize(
      object.archivedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'blocked_operations';
    yield serializers.serialize(
      object.blockedOperations,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'actor_id';
    yield serializers.serialize(
      object.actorId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleSchoolArchiveResponseDto object, {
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
    required TenancyLifecycleSchoolArchiveResponseDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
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
        case r'archived_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.archivedAt = valueDes;
          break;
        case r'blocked_operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.blockedOperations.replace(valueDes);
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
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleSchoolArchiveResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleSchoolArchiveResponseDtoBuilder();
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
