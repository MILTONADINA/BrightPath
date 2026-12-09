//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/assignment_page_meta_dto.dart';
import 'package:brightpath_api/src/model/transport_assignment_list_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assignment_page_response_dto.g.dart';

/// AssignmentPageResponseDto
///
/// Properties:
/// * [data] - Assignments with student identity, route and stop
/// * [meta]
@BuiltValue()
abstract class AssignmentPageResponseDto
    implements
        Built<AssignmentPageResponseDto, AssignmentPageResponseDtoBuilder> {
  /// Assignments with student identity, route and stop
  @BuiltValueField(wireName: r'data')
  BuiltList<TransportAssignmentListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  AssignmentPageMetaDto get meta;

  AssignmentPageResponseDto._();

  factory AssignmentPageResponseDto([
    void updates(AssignmentPageResponseDtoBuilder b),
  ]) = _$AssignmentPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignmentPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignmentPageResponseDto> get serializer =>
      _$AssignmentPageResponseDtoSerializer();
}

class _$AssignmentPageResponseDtoSerializer
    implements PrimitiveSerializer<AssignmentPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    AssignmentPageResponseDto,
    _$AssignmentPageResponseDto,
  ];

  @override
  final String wireName = r'AssignmentPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignmentPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TransportAssignmentListItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AssignmentPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignmentPageResponseDto object, {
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
    required AssignmentPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TransportAssignmentListItemDto),
                    ]),
                  )
                  as BuiltList<TransportAssignmentListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssignmentPageMetaDto),
                  )
                  as AssignmentPageMetaDto;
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
  AssignmentPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignmentPageResponseDtoBuilder();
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
