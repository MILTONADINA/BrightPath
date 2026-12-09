//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_pack_download_dto.g.dart';

/// LmsOfflinePackDownloadDto
///
/// Properties:
/// * [dataCostWarningAcknowledged] - The approved data-cost warning was shown and accepted
/// * [intentId] - Logical-effect key
/// * [organizationId] - ADR-006 leaf school
/// * [deviceId] - Registered device id (opaque)
/// * [deviceInfo]
@BuiltValue()
abstract class LmsOfflinePackDownloadDto
    implements
        Built<LmsOfflinePackDownloadDto, LmsOfflinePackDownloadDtoBuilder> {
  /// The approved data-cost warning was shown and accepted
  @BuiltValueField(wireName: r'data_cost_warning_acknowledged')
  bool? get dataCostWarningAcknowledged;

  /// Logical-effect key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// ADR-006 leaf school
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Registered device id (opaque)
  @BuiltValueField(wireName: r'device_id')
  String get deviceId;

  @BuiltValueField(wireName: r'device_info')
  JsonObject? get deviceInfo;

  LmsOfflinePackDownloadDto._();

  factory LmsOfflinePackDownloadDto([
    void updates(LmsOfflinePackDownloadDtoBuilder b),
  ]) = _$LmsOfflinePackDownloadDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflinePackDownloadDtoBuilder b) =>
      b..dataCostWarningAcknowledged = false;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflinePackDownloadDto> get serializer =>
      _$LmsOfflinePackDownloadDtoSerializer();
}

class _$LmsOfflinePackDownloadDtoSerializer
    implements PrimitiveSerializer<LmsOfflinePackDownloadDto> {
  @override
  final Iterable<Type> types = const [
    LmsOfflinePackDownloadDto,
    _$LmsOfflinePackDownloadDto,
  ];

  @override
  final String wireName = r'LmsOfflinePackDownloadDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflinePackDownloadDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.dataCostWarningAcknowledged != null) {
      yield r'data_cost_warning_acknowledged';
      yield serializers.serialize(
        object.dataCostWarningAcknowledged,
        specifiedType: const FullType(bool),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'device_id';
    yield serializers.serialize(
      object.deviceId,
      specifiedType: const FullType(String),
    );
    if (object.deviceInfo != null) {
      yield r'device_info';
      yield serializers.serialize(
        object.deviceInfo,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflinePackDownloadDto object, {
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
    required LmsOfflinePackDownloadDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data_cost_warning_acknowledged':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.dataCostWarningAcknowledged = valueDes;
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'device_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceId = valueDes;
          break;
        case r'device_info':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.deviceInfo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflinePackDownloadDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflinePackDownloadDtoBuilder();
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
