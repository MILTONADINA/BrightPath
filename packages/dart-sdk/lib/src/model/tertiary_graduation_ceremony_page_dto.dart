//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_graduation_ceremony_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_ceremony_page_dto.g.dart';

/// TertiaryGraduationCeremonyPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class TertiaryGraduationCeremonyPageDto
    implements
        Built<
          TertiaryGraduationCeremonyPageDto,
          TertiaryGraduationCeremonyPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TertiaryGraduationCeremonyDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  TertiaryGraduationCeremonyPageDto._();

  factory TertiaryGraduationCeremonyPageDto([
    void updates(TertiaryGraduationCeremonyPageDtoBuilder b),
  ]) = _$TertiaryGraduationCeremonyPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationCeremonyPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationCeremonyPageDto> get serializer =>
      _$TertiaryGraduationCeremonyPageDtoSerializer();
}

class _$TertiaryGraduationCeremonyPageDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationCeremonyPageDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationCeremonyPageDto,
    _$TertiaryGraduationCeremonyPageDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationCeremonyPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationCeremonyPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryGraduationCeremonyDto),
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
    TertiaryGraduationCeremonyPageDto object, {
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
    required TertiaryGraduationCeremonyPageDtoBuilder result,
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
                      FullType(TertiaryGraduationCeremonyDto),
                    ]),
                  )
                  as BuiltList<TertiaryGraduationCeremonyDto>;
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
  TertiaryGraduationCeremonyPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationCeremonyPageDtoBuilder();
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
