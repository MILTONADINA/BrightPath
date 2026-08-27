//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/credit_note_page_meta_dto.dart';
import 'package:brightpath_api/src/model/credit_note_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'credit_note_page_response_dto.g.dart';

/// CreditNotePageResponseDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class CreditNotePageResponseDto
    implements
        Built<CreditNotePageResponseDto, CreditNotePageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<CreditNoteResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  CreditNotePageMetaDto get meta;

  CreditNotePageResponseDto._();

  factory CreditNotePageResponseDto([
    void updates(CreditNotePageResponseDtoBuilder b),
  ]) = _$CreditNotePageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreditNotePageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreditNotePageResponseDto> get serializer =>
      _$CreditNotePageResponseDtoSerializer();
}

class _$CreditNotePageResponseDtoSerializer
    implements PrimitiveSerializer<CreditNotePageResponseDto> {
  @override
  final Iterable<Type> types = const [
    CreditNotePageResponseDto,
    _$CreditNotePageResponseDto,
  ];

  @override
  final String wireName = r'CreditNotePageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreditNotePageResponseDto object, {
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
        FullType(CreditNoteResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(CreditNotePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreditNotePageResponseDto object, {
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
    required CreditNotePageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CreditNoteResponseDto),
                    ]),
                  )
                  as BuiltList<CreditNoteResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CreditNotePageMetaDto),
                  )
                  as CreditNotePageMetaDto;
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
  CreditNotePageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreditNotePageResponseDtoBuilder();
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
