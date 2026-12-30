//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_record_page_meta_dto.g.dart';

/// SchoolRecordPageMetaDto
///
/// Properties:
/// * [limit]
/// * [nextCursor]
@BuiltValue()
abstract class SchoolRecordPageMetaDto
    implements Built<SchoolRecordPageMetaDto, SchoolRecordPageMetaDtoBuilder> {
  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  SchoolRecordPageMetaDto._();

  factory SchoolRecordPageMetaDto(
          [void updates(SchoolRecordPageMetaDtoBuilder b)]) =
      _$SchoolRecordPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolRecordPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolRecordPageMetaDto> get serializer =>
      _$SchoolRecordPageMetaDtoSerializer();
}

class _$SchoolRecordPageMetaDtoSerializer
    implements PrimitiveSerializer<SchoolRecordPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    SchoolRecordPageMetaDto,
    _$SchoolRecordPageMetaDto
  ];

  @override
  final String wireName = r'SchoolRecordPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolRecordPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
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
    SchoolRecordPageMetaDto object, {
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
    required SchoolRecordPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.limit = valueDes;
          break;
        case r'nextCursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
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
  SchoolRecordPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolRecordPageMetaDtoBuilder();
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
