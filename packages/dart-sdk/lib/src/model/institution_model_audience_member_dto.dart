//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_audience_member_dto.g.dart';

/// InstitutionModelAudienceMemberDto
///
/// Properties:
/// * [id]
/// * [subjectId]
/// * [recipientId]
/// * [status]
/// * [denialReason]
/// * [dispatchedAt]
@BuiltValue()
abstract class InstitutionModelAudienceMemberDto
    implements
        Built<
          InstitutionModelAudienceMemberDto,
          InstitutionModelAudienceMemberDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  @BuiltValueField(wireName: r'status')
  InstitutionModelAudienceMemberDtoStatusEnum get status;
  // enum statusEnum {  eligible,  dispatching,  sent_sandbox,  denied,  };

  @BuiltValueField(wireName: r'denial_reason')
  String? get denialReason;

  @BuiltValueField(wireName: r'dispatched_at')
  DateTime? get dispatchedAt;

  InstitutionModelAudienceMemberDto._();

  factory InstitutionModelAudienceMemberDto([
    void updates(InstitutionModelAudienceMemberDtoBuilder b),
  ]) = _$InstitutionModelAudienceMemberDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelAudienceMemberDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelAudienceMemberDto> get serializer =>
      _$InstitutionModelAudienceMemberDtoSerializer();
}

class _$InstitutionModelAudienceMemberDtoSerializer
    implements PrimitiveSerializer<InstitutionModelAudienceMemberDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelAudienceMemberDto,
    _$InstitutionModelAudienceMemberDto,
  ];

  @override
  final String wireName = r'InstitutionModelAudienceMemberDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelAudienceMemberDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        InstitutionModelAudienceMemberDtoStatusEnum,
      ),
    );
    yield r'denial_reason';
    yield object.denialReason == null
        ? null
        : serializers.serialize(
            object.denialReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'dispatched_at';
    yield object.dispatchedAt == null
        ? null
        : serializers.serialize(
            object.dispatchedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelAudienceMemberDto object, {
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
    required InstitutionModelAudienceMemberDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
          break;
        case r'recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelAudienceMemberDtoStatusEnum,
                    ),
                  )
                  as InstitutionModelAudienceMemberDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'denial_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.denialReason = valueDes;
          break;
        case r'dispatched_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.dispatchedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelAudienceMemberDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelAudienceMemberDtoBuilder();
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

class InstitutionModelAudienceMemberDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'eligible')
  static const InstitutionModelAudienceMemberDtoStatusEnum eligible =
      _$institutionModelAudienceMemberDtoStatusEnum_eligible;
  @BuiltValueEnumConst(wireName: r'dispatching')
  static const InstitutionModelAudienceMemberDtoStatusEnum dispatching =
      _$institutionModelAudienceMemberDtoStatusEnum_dispatching;
  @BuiltValueEnumConst(wireName: r'sent_sandbox')
  static const InstitutionModelAudienceMemberDtoStatusEnum sentSandbox =
      _$institutionModelAudienceMemberDtoStatusEnum_sentSandbox;
  @BuiltValueEnumConst(wireName: r'denied')
  static const InstitutionModelAudienceMemberDtoStatusEnum denied =
      _$institutionModelAudienceMemberDtoStatusEnum_denied;

  static Serializer<InstitutionModelAudienceMemberDtoStatusEnum>
  get serializer => _$institutionModelAudienceMemberDtoStatusEnumSerializer;

  const InstitutionModelAudienceMemberDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelAudienceMemberDtoStatusEnum> get values =>
      _$institutionModelAudienceMemberDtoStatusEnumValues;
  static InstitutionModelAudienceMemberDtoStatusEnum valueOf(String name) =>
      _$institutionModelAudienceMemberDtoStatusEnumValueOf(name);
}
