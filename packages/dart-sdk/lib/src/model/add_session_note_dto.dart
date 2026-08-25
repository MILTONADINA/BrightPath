//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'add_session_note_dto.g.dart';

/// AddSessionNoteDto
///
/// Properties:
/// * [noteType] - Kind of note being recorded.
/// * [content] - Free-text note content.
@BuiltValue()
abstract class AddSessionNoteDto
    implements Built<AddSessionNoteDto, AddSessionNoteDtoBuilder> {
  /// Kind of note being recorded.
  @BuiltValueField(wireName: r'note_type')
  AddSessionNoteDtoNoteTypeEnum get noteType;
  // enum noteTypeEnum {  observation,  intervention,  progress,  };

  /// Free-text note content.
  @BuiltValueField(wireName: r'content')
  String get content;

  AddSessionNoteDto._();

  factory AddSessionNoteDto([void updates(AddSessionNoteDtoBuilder b)]) =
      _$AddSessionNoteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AddSessionNoteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AddSessionNoteDto> get serializer =>
      _$AddSessionNoteDtoSerializer();
}

class _$AddSessionNoteDtoSerializer
    implements PrimitiveSerializer<AddSessionNoteDto> {
  @override
  final Iterable<Type> types = const [AddSessionNoteDto, _$AddSessionNoteDto];

  @override
  final String wireName = r'AddSessionNoteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AddSessionNoteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'note_type';
    yield serializers.serialize(
      object.noteType,
      specifiedType: const FullType(AddSessionNoteDtoNoteTypeEnum),
    );
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AddSessionNoteDto object, {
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
    required AddSessionNoteDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'note_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AddSessionNoteDtoNoteTypeEnum,
                    ),
                  )
                  as AddSessionNoteDtoNoteTypeEnum;
          result.noteType = valueDes;
          break;
        case r'content':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.content = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AddSessionNoteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AddSessionNoteDtoBuilder();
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

class AddSessionNoteDtoNoteTypeEnum extends EnumClass {
  /// Kind of note being recorded.
  @BuiltValueEnumConst(wireName: r'observation')
  static const AddSessionNoteDtoNoteTypeEnum observation =
      _$addSessionNoteDtoNoteTypeEnum_observation;

  /// Kind of note being recorded.
  @BuiltValueEnumConst(wireName: r'intervention')
  static const AddSessionNoteDtoNoteTypeEnum intervention =
      _$addSessionNoteDtoNoteTypeEnum_intervention;

  /// Kind of note being recorded.
  @BuiltValueEnumConst(wireName: r'progress')
  static const AddSessionNoteDtoNoteTypeEnum progress =
      _$addSessionNoteDtoNoteTypeEnum_progress;

  static Serializer<AddSessionNoteDtoNoteTypeEnum> get serializer =>
      _$addSessionNoteDtoNoteTypeEnumSerializer;

  const AddSessionNoteDtoNoteTypeEnum._(String name) : super(name);

  static BuiltSet<AddSessionNoteDtoNoteTypeEnum> get values =>
      _$addSessionNoteDtoNoteTypeEnumValues;
  static AddSessionNoteDtoNoteTypeEnum valueOf(String name) =>
      _$addSessionNoteDtoNoteTypeEnumValueOf(name);
}
