//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_graduation_clearance_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_clearance_page_dto.g.dart';

/// TertiaryGraduationClearancePageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class TertiaryGraduationClearancePageDto
    implements
        Built<
          TertiaryGraduationClearancePageDto,
          TertiaryGraduationClearancePageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TertiaryGraduationClearanceDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  TertiaryGraduationClearancePageDto._();

  factory TertiaryGraduationClearancePageDto([
    void updates(TertiaryGraduationClearancePageDtoBuilder b),
  ]) = _$TertiaryGraduationClearancePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationClearancePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationClearancePageDto> get serializer =>
      _$TertiaryGraduationClearancePageDtoSerializer();
}

class _$TertiaryGraduationClearancePageDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationClearancePageDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationClearancePageDto,
    _$TertiaryGraduationClearancePageDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationClearancePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationClearancePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryGraduationClearanceDto),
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
    TertiaryGraduationClearancePageDto object, {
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
    required TertiaryGraduationClearancePageDtoBuilder result,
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
                      FullType(TertiaryGraduationClearanceDto),
                    ]),
                  )
                  as BuiltList<TertiaryGraduationClearanceDto>;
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
  TertiaryGraduationClearancePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationClearancePageDtoBuilder();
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
