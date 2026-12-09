//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_video_provider_operation_status_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_provider_profile_response_dto.g.dart';

/// LmsVideoProviderProfileResponseDto
///
/// Properties:
/// * [organizationId]
/// * [operations]
@BuiltValue()
abstract class LmsVideoProviderProfileResponseDto
    implements
        Built<
          LmsVideoProviderProfileResponseDto,
          LmsVideoProviderProfileResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'operations')
  BuiltList<LmsVideoProviderOperationStatusDto> get operations;

  LmsVideoProviderProfileResponseDto._();

  factory LmsVideoProviderProfileResponseDto([
    void updates(LmsVideoProviderProfileResponseDtoBuilder b),
  ]) = _$LmsVideoProviderProfileResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoProviderProfileResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoProviderProfileResponseDto> get serializer =>
      _$LmsVideoProviderProfileResponseDtoSerializer();
}

class _$LmsVideoProviderProfileResponseDtoSerializer
    implements PrimitiveSerializer<LmsVideoProviderProfileResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoProviderProfileResponseDto,
    _$LmsVideoProviderProfileResponseDto,
  ];

  @override
  final String wireName = r'LmsVideoProviderProfileResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoProviderProfileResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'operations';
    yield serializers.serialize(
      object.operations,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsVideoProviderOperationStatusDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoProviderProfileResponseDto object, {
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
    required LmsVideoProviderProfileResponseDtoBuilder result,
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
        case r'operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsVideoProviderOperationStatusDto),
                    ]),
                  )
                  as BuiltList<LmsVideoProviderOperationStatusDto>;
          result.operations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoProviderProfileResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoProviderProfileResponseDtoBuilder();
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
