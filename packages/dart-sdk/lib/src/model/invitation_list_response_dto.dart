//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/invitation_row_response_dto.dart';
import 'package:brightpath_api/src/model/onboarding_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'invitation_list_response_dto.g.dart';

/// InvitationListResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class InvitationListResponseDto
    implements
        Built<InvitationListResponseDto, InvitationListResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<InvitationRowResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  OnboardingPageMetaDto get meta;

  InvitationListResponseDto._();

  factory InvitationListResponseDto([
    void updates(InvitationListResponseDtoBuilder b),
  ]) = _$InvitationListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InvitationListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InvitationListResponseDto> get serializer =>
      _$InvitationListResponseDtoSerializer();
}

class _$InvitationListResponseDtoSerializer
    implements PrimitiveSerializer<InvitationListResponseDto> {
  @override
  final Iterable<Type> types = const [
    InvitationListResponseDto,
    _$InvitationListResponseDto,
  ];

  @override
  final String wireName = r'InvitationListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InvitationListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(InvitationRowResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(OnboardingPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InvitationListResponseDto object, {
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
    required InvitationListResponseDtoBuilder result,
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
                      FullType(InvitationRowResponseDto),
                    ]),
                  )
                  as BuiltList<InvitationRowResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(OnboardingPageMetaDto),
                  )
                  as OnboardingPageMetaDto;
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
  InvitationListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InvitationListResponseDtoBuilder();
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
