//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_choice_dto.g.dart';

/// RecordChoiceDto
///
/// Properties:
/// * [id]
/// * [displayName]
/// * [position]
@BuiltValue()
abstract class RecordChoiceDto
    implements Built<RecordChoiceDto, RecordChoiceDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'display_name')
  String get displayName;

  @BuiltValueField(wireName: r'position')
  String? get position;

  RecordChoiceDto._();

  factory RecordChoiceDto([void updates(RecordChoiceDtoBuilder b)]) =
      _$RecordChoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordChoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordChoiceDto> get serializer =>
      _$RecordChoiceDtoSerializer();
}

class _$RecordChoiceDtoSerializer
    implements PrimitiveSerializer<RecordChoiceDto> {
  @override
  final Iterable<Type> types = const [RecordChoiceDto, _$RecordChoiceDto];

  @override
  final String wireName = r'RecordChoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordChoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'display_name';
    yield serializers.serialize(
      object.displayName,
      specifiedType: const FullType(String),
    );
    yield r'position';
    yield object.position == null
        ? null
        : serializers.serialize(
            object.position,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordChoiceDto object, {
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
    required RecordChoiceDtoBuilder result,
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
        case r'display_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.displayName = valueDes;
          break;
        case r'position':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.position = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordChoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordChoiceDtoBuilder();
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
