//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_publication_policy_pending_draft_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_policy_pending_dto.g.dart';

/// AcademicPublicationPolicyPendingDto
///
/// Properties:
/// * [draft]
@BuiltValue()
abstract class AcademicPublicationPolicyPendingDto
    implements
        Built<AcademicPublicationPolicyPendingDto,
            AcademicPublicationPolicyPendingDtoBuilder> {
  @BuiltValueField(wireName: r'draft')
  AcademicPublicationPolicyPendingDraftDto? get draft;

  AcademicPublicationPolicyPendingDto._();

  factory AcademicPublicationPolicyPendingDto(
          [void updates(AcademicPublicationPolicyPendingDtoBuilder b)]) =
      _$AcademicPublicationPolicyPendingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationPolicyPendingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationPolicyPendingDto> get serializer =>
      _$AcademicPublicationPolicyPendingDtoSerializer();
}

class _$AcademicPublicationPolicyPendingDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationPolicyPendingDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationPolicyPendingDto,
    _$AcademicPublicationPolicyPendingDto
  ];

  @override
  final String wireName = r'AcademicPublicationPolicyPendingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationPolicyPendingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'draft';
    yield object.draft == null
        ? null
        : serializers.serialize(
            object.draft,
            specifiedType: const FullType.nullable(
                AcademicPublicationPolicyPendingDraftDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationPolicyPendingDto object, {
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
    required AcademicPublicationPolicyPendingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'draft':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
                AcademicPublicationPolicyPendingDraftDto),
          ) as AcademicPublicationPolicyPendingDraftDto?;
          if (valueDes == null) continue;
          result.draft.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationPolicyPendingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationPolicyPendingDtoBuilder();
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
