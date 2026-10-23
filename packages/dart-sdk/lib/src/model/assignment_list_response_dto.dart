//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/assignment_list_item_dto.dart';
import 'package:brightpath_api/src/model/assignment_list_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assignment_list_response_dto.g.dart';

/// AssignmentListResponseDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AssignmentListResponseDto
    implements
        Built<AssignmentListResponseDto, AssignmentListResponseDtoBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<AssignmentListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  AssignmentListMetaDto? get meta;

  AssignmentListResponseDto._();

  factory AssignmentListResponseDto([
    void updates(AssignmentListResponseDtoBuilder b),
  ]) = _$AssignmentListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignmentListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignmentListResponseDto> get serializer =>
      _$AssignmentListResponseDtoSerializer();
}

class _$AssignmentListResponseDtoSerializer
    implements PrimitiveSerializer<AssignmentListResponseDto> {
  @override
  final Iterable<Type> types = const [
    AssignmentListResponseDto,
    _$AssignmentListResponseDto,
  ];

  @override
  final String wireName = r'AssignmentListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignmentListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AssignmentListItemDto),
      ]),
    );
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(AssignmentListMetaDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignmentListResponseDto object, {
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
    required AssignmentListResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(AssignmentListItemDto),
            ]),
          ) as BuiltList<AssignmentListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssignmentListMetaDto),
          ) as AssignmentListMetaDto;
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
  AssignmentListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignmentListResponseDtoBuilder();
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
