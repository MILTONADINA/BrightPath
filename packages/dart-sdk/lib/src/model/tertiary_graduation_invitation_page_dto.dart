//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_graduation_invitation_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_invitation_page_dto.g.dart';

/// TertiaryGraduationInvitationPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class TertiaryGraduationInvitationPageDto
    implements
        Built<
          TertiaryGraduationInvitationPageDto,
          TertiaryGraduationInvitationPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TertiaryGraduationInvitationDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  TertiaryGraduationInvitationPageDto._();

  factory TertiaryGraduationInvitationPageDto([
    void updates(TertiaryGraduationInvitationPageDtoBuilder b),
  ]) = _$TertiaryGraduationInvitationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationInvitationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationInvitationPageDto> get serializer =>
      _$TertiaryGraduationInvitationPageDtoSerializer();
}

class _$TertiaryGraduationInvitationPageDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationInvitationPageDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationInvitationPageDto,
    _$TertiaryGraduationInvitationPageDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationInvitationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationInvitationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryGraduationInvitationDto),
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
    TertiaryGraduationInvitationPageDto object, {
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
    required TertiaryGraduationInvitationPageDtoBuilder result,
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
                      FullType(TertiaryGraduationInvitationDto),
                    ]),
                  )
                  as BuiltList<TertiaryGraduationInvitationDto>;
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
  TertiaryGraduationInvitationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationInvitationPageDtoBuilder();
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
