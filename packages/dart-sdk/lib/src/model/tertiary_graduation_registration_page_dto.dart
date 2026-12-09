//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_graduation_registration_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_registration_page_dto.g.dart';

/// TertiaryGraduationRegistrationPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
/// * [historyTruncated] - True when the bounded history read was cut; narrow the page to see all
@BuiltValue()
abstract class TertiaryGraduationRegistrationPageDto
    implements
        Built<
          TertiaryGraduationRegistrationPageDto,
          TertiaryGraduationRegistrationPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TertiaryGraduationRegistrationDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// True when the bounded history read was cut; narrow the page to see all
  @BuiltValueField(wireName: r'history_truncated')
  bool get historyTruncated;

  TertiaryGraduationRegistrationPageDto._();

  factory TertiaryGraduationRegistrationPageDto([
    void updates(TertiaryGraduationRegistrationPageDtoBuilder b),
  ]) = _$TertiaryGraduationRegistrationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationRegistrationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationRegistrationPageDto> get serializer =>
      _$TertiaryGraduationRegistrationPageDtoSerializer();
}

class _$TertiaryGraduationRegistrationPageDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationRegistrationPageDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationRegistrationPageDto,
    _$TertiaryGraduationRegistrationPageDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationRegistrationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationRegistrationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryGraduationRegistrationDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'history_truncated';
    yield serializers.serialize(
      object.historyTruncated,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryGraduationRegistrationPageDto object, {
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
    required TertiaryGraduationRegistrationPageDtoBuilder result,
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
                      FullType(TertiaryGraduationRegistrationDto),
                    ]),
                  )
                  as BuiltList<TertiaryGraduationRegistrationDto>;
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
        case r'history_truncated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.historyTruncated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryGraduationRegistrationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationRegistrationPageDtoBuilder();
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
