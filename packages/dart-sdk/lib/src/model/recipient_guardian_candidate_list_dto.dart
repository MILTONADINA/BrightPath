//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/recipient_guardian_candidate_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recipient_guardian_candidate_list_dto.g.dart';

/// RecipientGuardianCandidateListDto
///
/// Properties:
/// * [items]
@BuiltValue()
abstract class RecipientGuardianCandidateListDto
    implements
        Built<RecipientGuardianCandidateListDto,
            RecipientGuardianCandidateListDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<RecipientGuardianCandidateDto> get items;

  RecipientGuardianCandidateListDto._();

  factory RecipientGuardianCandidateListDto(
          [void updates(RecipientGuardianCandidateListDtoBuilder b)]) =
      _$RecipientGuardianCandidateListDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecipientGuardianCandidateListDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecipientGuardianCandidateListDto> get serializer =>
      _$RecipientGuardianCandidateListDtoSerializer();
}

class _$RecipientGuardianCandidateListDtoSerializer
    implements PrimitiveSerializer<RecipientGuardianCandidateListDto> {
  @override
  final Iterable<Type> types = const [
    RecipientGuardianCandidateListDto,
    _$RecipientGuardianCandidateListDto
  ];

  @override
  final String wireName = r'RecipientGuardianCandidateListDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecipientGuardianCandidateListDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(RecipientGuardianCandidateDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecipientGuardianCandidateListDto object, {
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
    required RecipientGuardianCandidateListDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RecipientGuardianCandidateDto)]),
          ) as BuiltList<RecipientGuardianCandidateDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecipientGuardianCandidateListDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecipientGuardianCandidateListDtoBuilder();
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
