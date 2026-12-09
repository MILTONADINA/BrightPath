//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/staff_work_leave_capture_channel_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_capture_capabilities_response_dto.g.dart';

/// StaffWorkLeaveCaptureCapabilitiesResponseDto
///
/// Properties:
/// * [organizationId]
/// * [channels]
@BuiltValue()
abstract class StaffWorkLeaveCaptureCapabilitiesResponseDto
    implements
        Built<
          StaffWorkLeaveCaptureCapabilitiesResponseDto,
          StaffWorkLeaveCaptureCapabilitiesResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'channels')
  BuiltList<StaffWorkLeaveCaptureChannelDto> get channels;

  StaffWorkLeaveCaptureCapabilitiesResponseDto._();

  factory StaffWorkLeaveCaptureCapabilitiesResponseDto([
    void updates(StaffWorkLeaveCaptureCapabilitiesResponseDtoBuilder b),
  ]) = _$StaffWorkLeaveCaptureCapabilitiesResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    StaffWorkLeaveCaptureCapabilitiesResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveCaptureCapabilitiesResponseDto>
  get serializer => _$StaffWorkLeaveCaptureCapabilitiesResponseDtoSerializer();
}

class _$StaffWorkLeaveCaptureCapabilitiesResponseDtoSerializer
    implements
        PrimitiveSerializer<StaffWorkLeaveCaptureCapabilitiesResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveCaptureCapabilitiesResponseDto,
    _$StaffWorkLeaveCaptureCapabilitiesResponseDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveCaptureCapabilitiesResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveCaptureCapabilitiesResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'channels';
    yield serializers.serialize(
      object.channels,
      specifiedType: const FullType(BuiltList, [
        FullType(StaffWorkLeaveCaptureChannelDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveCaptureCapabilitiesResponseDto object, {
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
    required StaffWorkLeaveCaptureCapabilitiesResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'channels':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffWorkLeaveCaptureChannelDto),
                    ]),
                  )
                  as BuiltList<StaffWorkLeaveCaptureChannelDto>;
          result.channels.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeaveCaptureCapabilitiesResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveCaptureCapabilitiesResponseDtoBuilder();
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
