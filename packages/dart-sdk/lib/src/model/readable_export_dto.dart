//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'readable_export_dto.g.dart';

/// ReadableExportDto
///
/// Properties:
/// * [id]
/// * [asOf]
@BuiltValue()
abstract class ReadableExportDto
    implements Built<ReadableExportDto, ReadableExportDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'as_of')
  DateTime get asOf;

  ReadableExportDto._();

  factory ReadableExportDto([void updates(ReadableExportDtoBuilder b)]) =
      _$ReadableExportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReadableExportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReadableExportDto> get serializer =>
      _$ReadableExportDtoSerializer();
}

class _$ReadableExportDtoSerializer
    implements PrimitiveSerializer<ReadableExportDto> {
  @override
  final Iterable<Type> types = const [ReadableExportDto, _$ReadableExportDto];

  @override
  final String wireName = r'ReadableExportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReadableExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReadableExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ReadableExportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'as_of':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.asOf = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReadableExportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReadableExportDtoBuilder();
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
