//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_pack_download_result_dto.g.dart';

/// LmsOfflinePackDownloadResultDto
///
/// Properties:
/// * [success]
/// * [status]
/// * [leaseId]
/// * [expiresAt]
/// * [warningKey]
/// * [sizeBytes]
/// * [resumable] - True only when resumability is approved
@BuiltValue()
abstract class LmsOfflinePackDownloadResultDto
    implements
        Built<
          LmsOfflinePackDownloadResultDto,
          LmsOfflinePackDownloadResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'status')
  LmsOfflinePackDownloadResultDtoStatusEnum get status;
  // enum statusEnum {  downloaded,  warning_required,  };

  @BuiltValueField(wireName: r'lease_id')
  String? get leaseId;

  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  @BuiltValueField(wireName: r'warning_key')
  String? get warningKey;

  @BuiltValueField(wireName: r'size_bytes')
  num? get sizeBytes;

  /// True only when resumability is approved
  @BuiltValueField(wireName: r'resumable')
  bool get resumable;

  LmsOfflinePackDownloadResultDto._();

  factory LmsOfflinePackDownloadResultDto([
    void updates(LmsOfflinePackDownloadResultDtoBuilder b),
  ]) = _$LmsOfflinePackDownloadResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflinePackDownloadResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflinePackDownloadResultDto> get serializer =>
      _$LmsOfflinePackDownloadResultDtoSerializer();
}

class _$LmsOfflinePackDownloadResultDtoSerializer
    implements PrimitiveSerializer<LmsOfflinePackDownloadResultDto> {
  @override
  final Iterable<Type> types = const [
    LmsOfflinePackDownloadResultDto,
    _$LmsOfflinePackDownloadResultDto,
  ];

  @override
  final String wireName = r'LmsOfflinePackDownloadResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflinePackDownloadResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LmsOfflinePackDownloadResultDtoStatusEnum),
    );
    yield r'lease_id';
    yield object.leaseId == null
        ? null
        : serializers.serialize(
            object.leaseId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'expires_at';
    yield object.expiresAt == null
        ? null
        : serializers.serialize(
            object.expiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'warning_key';
    yield object.warningKey == null
        ? null
        : serializers.serialize(
            object.warningKey,
            specifiedType: const FullType.nullable(String),
          );
    yield r'size_bytes';
    yield object.sizeBytes == null
        ? null
        : serializers.serialize(
            object.sizeBytes,
            specifiedType: const FullType.nullable(num),
          );
    yield r'resumable';
    yield serializers.serialize(
      object.resumable,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflinePackDownloadResultDto object, {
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
    required LmsOfflinePackDownloadResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsOfflinePackDownloadResultDtoStatusEnum,
                    ),
                  )
                  as LmsOfflinePackDownloadResultDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'lease_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.leaseId = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        case r'warning_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.warningKey = valueDes;
          break;
        case r'size_bytes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.sizeBytes = valueDes;
          break;
        case r'resumable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.resumable = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflinePackDownloadResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflinePackDownloadResultDtoBuilder();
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

class LmsOfflinePackDownloadResultDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'downloaded')
  static const LmsOfflinePackDownloadResultDtoStatusEnum downloaded =
      _$lmsOfflinePackDownloadResultDtoStatusEnum_downloaded;
  @BuiltValueEnumConst(wireName: r'warning_required')
  static const LmsOfflinePackDownloadResultDtoStatusEnum warningRequired =
      _$lmsOfflinePackDownloadResultDtoStatusEnum_warningRequired;

  static Serializer<LmsOfflinePackDownloadResultDtoStatusEnum> get serializer =>
      _$lmsOfflinePackDownloadResultDtoStatusEnumSerializer;

  const LmsOfflinePackDownloadResultDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LmsOfflinePackDownloadResultDtoStatusEnum> get values =>
      _$lmsOfflinePackDownloadResultDtoStatusEnumValues;
  static LmsOfflinePackDownloadResultDtoStatusEnum valueOf(String name) =>
      _$lmsOfflinePackDownloadResultDtoStatusEnumValueOf(name);
}
