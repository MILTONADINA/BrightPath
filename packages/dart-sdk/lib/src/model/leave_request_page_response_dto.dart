//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/leave_request_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/leave_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'leave_request_page_response_dto.g.dart';

/// LeaveRequestPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LeaveRequestPageResponseDto
    implements
        Built<LeaveRequestPageResponseDto, LeaveRequestPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<LeaveRequestResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  LeavePageMetaDto get meta;

  LeaveRequestPageResponseDto._();

  factory LeaveRequestPageResponseDto([
    void updates(LeaveRequestPageResponseDtoBuilder b),
  ]) = _$LeaveRequestPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LeaveRequestPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LeaveRequestPageResponseDto> get serializer =>
      _$LeaveRequestPageResponseDtoSerializer();
}

class _$LeaveRequestPageResponseDtoSerializer
    implements PrimitiveSerializer<LeaveRequestPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    LeaveRequestPageResponseDto,
    _$LeaveRequestPageResponseDto,
  ];

  @override
  final String wireName = r'LeaveRequestPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LeaveRequestPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LeaveRequestResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LeavePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LeaveRequestPageResponseDto object, {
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
    required LeaveRequestPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(LeaveRequestResponseDto),
            ]),
          ) as BuiltList<LeaveRequestResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LeavePageMetaDto),
          ) as LeavePageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LeaveRequestPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LeaveRequestPageResponseDtoBuilder();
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
