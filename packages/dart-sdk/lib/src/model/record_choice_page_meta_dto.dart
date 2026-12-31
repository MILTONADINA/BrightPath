//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_choice_page_meta_dto.g.dart';

/// RecordChoicePageMetaDto
///
/// Properties:
/// * [nextCursor]
@BuiltValue()
abstract class RecordChoicePageMetaDto
    implements Built<RecordChoicePageMetaDto, RecordChoicePageMetaDtoBuilder> {
  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  RecordChoicePageMetaDto._();

  factory RecordChoicePageMetaDto(
          [void updates(RecordChoicePageMetaDtoBuilder b)]) =
      _$RecordChoicePageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordChoicePageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordChoicePageMetaDto> get serializer =>
      _$RecordChoicePageMetaDtoSerializer();
}

class _$RecordChoicePageMetaDtoSerializer
    implements PrimitiveSerializer<RecordChoicePageMetaDto> {
  @override
  final Iterable<Type> types = const [
    RecordChoicePageMetaDto,
    _$RecordChoicePageMetaDto
  ];

  @override
  final String wireName = r'RecordChoicePageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordChoicePageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    RecordChoicePageMetaDto object, {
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
    required RecordChoicePageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  RecordChoicePageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordChoicePageMetaDtoBuilder();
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
