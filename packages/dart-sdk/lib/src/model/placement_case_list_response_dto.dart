//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/placement_case_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_case_list_response_dto.g.dart';

/// PlacementCaseListResponseDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class PlacementCaseListResponseDto
    implements
        Built<
          PlacementCaseListResponseDto,
          PlacementCaseListResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<PlacementCaseResponseDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  PlacementCaseListResponseDto._();

  factory PlacementCaseListResponseDto([
    void updates(PlacementCaseListResponseDtoBuilder b),
  ]) = _$PlacementCaseListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementCaseListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementCaseListResponseDto> get serializer =>
      _$PlacementCaseListResponseDtoSerializer();
}

class _$PlacementCaseListResponseDtoSerializer
    implements PrimitiveSerializer<PlacementCaseListResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlacementCaseListResponseDto,
    _$PlacementCaseListResponseDto,
  ];

  @override
  final String wireName = r'PlacementCaseListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementCaseListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(PlacementCaseResponseDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementCaseListResponseDto object, {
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
    required PlacementCaseListResponseDtoBuilder result,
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
                      FullType(PlacementCaseResponseDto),
                    ]),
                  )
                  as BuiltList<PlacementCaseResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementCaseListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementCaseListResponseDtoBuilder();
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
