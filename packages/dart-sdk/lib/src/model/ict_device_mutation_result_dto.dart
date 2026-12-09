//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/ict_custody_event_view_dto.dart';
import 'package:brightpath_api/src/model/ict_device_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_device_mutation_result_dto.g.dart';

/// IctDeviceMutationResultDto
///
/// Properties:
/// * [device]
/// * [custodyEvent]
/// * [replayed] - true when this response replays an earlier committed intent
@BuiltValue()
abstract class IctDeviceMutationResultDto
    implements
        Built<IctDeviceMutationResultDto, IctDeviceMutationResultDtoBuilder> {
  @BuiltValueField(wireName: r'device')
  IctDeviceViewDto get device;

  @BuiltValueField(wireName: r'custody_event')
  IctCustodyEventViewDto? get custodyEvent;

  /// true when this response replays an earlier committed intent
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  IctDeviceMutationResultDto._();

  factory IctDeviceMutationResultDto([
    void updates(IctDeviceMutationResultDtoBuilder b),
  ]) = _$IctDeviceMutationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctDeviceMutationResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctDeviceMutationResultDto> get serializer =>
      _$IctDeviceMutationResultDtoSerializer();
}

class _$IctDeviceMutationResultDtoSerializer
    implements PrimitiveSerializer<IctDeviceMutationResultDto> {
  @override
  final Iterable<Type> types = const [
    IctDeviceMutationResultDto,
    _$IctDeviceMutationResultDto,
  ];

  @override
  final String wireName = r'IctDeviceMutationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctDeviceMutationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'device';
    yield serializers.serialize(
      object.device,
      specifiedType: const FullType(IctDeviceViewDto),
    );
    yield r'custody_event';
    yield object.custodyEvent == null
        ? null
        : serializers.serialize(
            object.custodyEvent,
            specifiedType: const FullType.nullable(IctCustodyEventViewDto),
          );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctDeviceMutationResultDto object, {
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
    required IctDeviceMutationResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'device':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IctDeviceViewDto),
                  )
                  as IctDeviceViewDto;
          result.device.replace(valueDes);
          break;
        case r'custody_event':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      IctCustodyEventViewDto,
                    ),
                  )
                  as IctCustodyEventViewDto?;
          if (valueDes == null) continue;
          result.custodyEvent.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctDeviceMutationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctDeviceMutationResultDtoBuilder();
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
