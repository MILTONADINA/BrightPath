//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundary_writeoff_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_writeoff_page_dto.g.dart';

/// RecordBoundaryWriteoffPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class RecordBoundaryWriteoffPageDto
    implements
        Built<
          RecordBoundaryWriteoffPageDto,
          RecordBoundaryWriteoffPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<RecordBoundaryWriteoffResponseDto> get data;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  RecordBoundaryWriteoffPageDto._();

  factory RecordBoundaryWriteoffPageDto([
    void updates(RecordBoundaryWriteoffPageDtoBuilder b),
  ]) = _$RecordBoundaryWriteoffPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryWriteoffPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryWriteoffPageDto> get serializer =>
      _$RecordBoundaryWriteoffPageDtoSerializer();
}

class _$RecordBoundaryWriteoffPageDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryWriteoffPageDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryWriteoffPageDto,
    _$RecordBoundaryWriteoffPageDto,
  ];

  @override
  final String wireName = r'RecordBoundaryWriteoffPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryWriteoffPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(RecordBoundaryWriteoffResponseDto),
      ]),
    );
    yield r'nextCursor';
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
    RecordBoundaryWriteoffPageDto object, {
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
    required RecordBoundaryWriteoffPageDtoBuilder result,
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
                      FullType(RecordBoundaryWriteoffResponseDto),
                    ]),
                  )
                  as BuiltList<RecordBoundaryWriteoffResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'nextCursor':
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
  RecordBoundaryWriteoffPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryWriteoffPageDtoBuilder();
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
