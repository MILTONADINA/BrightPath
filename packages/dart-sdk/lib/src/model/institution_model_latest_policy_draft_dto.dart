//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_model_policy_draft_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_latest_policy_draft_dto.g.dart';

/// InstitutionModelLatestPolicyDraftDto
///
/// Properties:
/// * [draft]
/// * [currentVersionNo] - The base a new draft states; 0 when none.
@BuiltValue()
abstract class InstitutionModelLatestPolicyDraftDto
    implements
        Built<InstitutionModelLatestPolicyDraftDto,
            InstitutionModelLatestPolicyDraftDtoBuilder> {
  @BuiltValueField(wireName: r'draft')
  InstitutionModelPolicyDraftResponseDto? get draft;

  /// The base a new draft states; 0 when none.
  @BuiltValueField(wireName: r'current_version_no')
  num get currentVersionNo;

  InstitutionModelLatestPolicyDraftDto._();

  factory InstitutionModelLatestPolicyDraftDto(
          [void updates(InstitutionModelLatestPolicyDraftDtoBuilder b)]) =
      _$InstitutionModelLatestPolicyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelLatestPolicyDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelLatestPolicyDraftDto> get serializer =>
      _$InstitutionModelLatestPolicyDraftDtoSerializer();
}

class _$InstitutionModelLatestPolicyDraftDtoSerializer
    implements PrimitiveSerializer<InstitutionModelLatestPolicyDraftDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelLatestPolicyDraftDto,
    _$InstitutionModelLatestPolicyDraftDto
  ];

  @override
  final String wireName = r'InstitutionModelLatestPolicyDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelLatestPolicyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'draft';
    yield object.draft == null
        ? null
        : serializers.serialize(
            object.draft,
            specifiedType:
                const FullType.nullable(InstitutionModelPolicyDraftResponseDto),
          );
    yield r'current_version_no';
    yield serializers.serialize(
      object.currentVersionNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelLatestPolicyDraftDto object, {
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
    required InstitutionModelLatestPolicyDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'draft':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType.nullable(InstitutionModelPolicyDraftResponseDto),
          ) as InstitutionModelPolicyDraftResponseDto?;
          if (valueDes == null) continue;
          result.draft.replace(valueDes);
          break;
        case r'current_version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.currentVersionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelLatestPolicyDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelLatestPolicyDraftDtoBuilder();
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
