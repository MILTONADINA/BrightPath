//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_manifest_entry_dto.g.dart';

/// LmsOfflineManifestEntryDto
///
/// Properties:
/// * [leaseId]
/// * [authorizationId]
/// * [resourceKind]
/// * [resourceId]
/// * [resourceVersion]
/// * [status]
/// * [byteBound]
/// * [itemBound]
/// * [expiresAt]
@BuiltValue()
abstract class LmsOfflineManifestEntryDto
    implements
        Built<LmsOfflineManifestEntryDto, LmsOfflineManifestEntryDtoBuilder> {
  @BuiltValueField(wireName: r'lease_id')
  String get leaseId;

  @BuiltValueField(wireName: r'authorization_id')
  String get authorizationId;

  @BuiltValueField(wireName: r'resource_kind')
  String get resourceKind;

  @BuiltValueField(wireName: r'resource_id')
  String get resourceId;

  @BuiltValueField(wireName: r'resource_version')
  String get resourceVersion;

  @BuiltValueField(wireName: r'status')
  LmsOfflineManifestEntryDtoStatusEnum get status;
  // enum statusEnum {  ready,  expired,  locked,  };

  @BuiltValueField(wireName: r'byte_bound')
  num? get byteBound;

  @BuiltValueField(wireName: r'item_bound')
  num? get itemBound;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  LmsOfflineManifestEntryDto._();

  factory LmsOfflineManifestEntryDto([
    void updates(LmsOfflineManifestEntryDtoBuilder b),
  ]) = _$LmsOfflineManifestEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflineManifestEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflineManifestEntryDto> get serializer =>
      _$LmsOfflineManifestEntryDtoSerializer();
}

class _$LmsOfflineManifestEntryDtoSerializer
    implements PrimitiveSerializer<LmsOfflineManifestEntryDto> {
  @override
  final Iterable<Type> types = const [
    LmsOfflineManifestEntryDto,
    _$LmsOfflineManifestEntryDto,
  ];

  @override
  final String wireName = r'LmsOfflineManifestEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflineManifestEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'lease_id';
    yield serializers.serialize(
      object.leaseId,
      specifiedType: const FullType(String),
    );
    yield r'authorization_id';
    yield serializers.serialize(
      object.authorizationId,
      specifiedType: const FullType(String),
    );
    yield r'resource_kind';
    yield serializers.serialize(
      object.resourceKind,
      specifiedType: const FullType(String),
    );
    yield r'resource_id';
    yield serializers.serialize(
      object.resourceId,
      specifiedType: const FullType(String),
    );
    yield r'resource_version';
    yield serializers.serialize(
      object.resourceVersion,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LmsOfflineManifestEntryDtoStatusEnum),
    );
    yield r'byte_bound';
    yield object.byteBound == null
        ? null
        : serializers.serialize(
            object.byteBound,
            specifiedType: const FullType.nullable(num),
          );
    yield r'item_bound';
    yield object.itemBound == null
        ? null
        : serializers.serialize(
            object.itemBound,
            specifiedType: const FullType.nullable(num),
          );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflineManifestEntryDto object, {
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
    required LmsOfflineManifestEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'lease_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leaseId = valueDes;
          break;
        case r'authorization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorizationId = valueDes;
          break;
        case r'resource_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resourceKind = valueDes;
          break;
        case r'resource_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resourceId = valueDes;
          break;
        case r'resource_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resourceVersion = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsOfflineManifestEntryDtoStatusEnum,
                    ),
                  )
                  as LmsOfflineManifestEntryDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'byte_bound':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.byteBound = valueDes;
          break;
        case r'item_bound':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.itemBound = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflineManifestEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflineManifestEntryDtoBuilder();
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

class LmsOfflineManifestEntryDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ready')
  static const LmsOfflineManifestEntryDtoStatusEnum ready =
      _$lmsOfflineManifestEntryDtoStatusEnum_ready;
  @BuiltValueEnumConst(wireName: r'expired')
  static const LmsOfflineManifestEntryDtoStatusEnum expired =
      _$lmsOfflineManifestEntryDtoStatusEnum_expired;
  @BuiltValueEnumConst(wireName: r'locked')
  static const LmsOfflineManifestEntryDtoStatusEnum locked =
      _$lmsOfflineManifestEntryDtoStatusEnum_locked;

  static Serializer<LmsOfflineManifestEntryDtoStatusEnum> get serializer =>
      _$lmsOfflineManifestEntryDtoStatusEnumSerializer;

  const LmsOfflineManifestEntryDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LmsOfflineManifestEntryDtoStatusEnum> get values =>
      _$lmsOfflineManifestEntryDtoStatusEnumValues;
  static LmsOfflineManifestEntryDtoStatusEnum valueOf(String name) =>
      _$lmsOfflineManifestEntryDtoStatusEnumValueOf(name);
}
