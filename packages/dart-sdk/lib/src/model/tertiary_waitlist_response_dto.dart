//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_waitlist_response_dto.g.dart';

/// TertiaryWaitlistResponseDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [response]
/// * [applicantRef]
/// * [note]
@BuiltValue()
abstract class TertiaryWaitlistResponseDto
    implements
        Built<TertiaryWaitlistResponseDto, TertiaryWaitlistResponseDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'response')
  TertiaryWaitlistResponseDtoResponseEnum get response;
  // enum responseEnum {  ACCEPT,  DECLINE,  };

  @BuiltValueField(wireName: r'applicant_ref')
  String get applicantRef;

  @BuiltValueField(wireName: r'note')
  String? get note;

  TertiaryWaitlistResponseDto._();

  factory TertiaryWaitlistResponseDto([
    void updates(TertiaryWaitlistResponseDtoBuilder b),
  ]) = _$TertiaryWaitlistResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryWaitlistResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryWaitlistResponseDto> get serializer =>
      _$TertiaryWaitlistResponseDtoSerializer();
}

class _$TertiaryWaitlistResponseDtoSerializer
    implements PrimitiveSerializer<TertiaryWaitlistResponseDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryWaitlistResponseDto,
    _$TertiaryWaitlistResponseDto,
  ];

  @override
  final String wireName = r'TertiaryWaitlistResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryWaitlistResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'response';
    yield serializers.serialize(
      object.response,
      specifiedType: const FullType(TertiaryWaitlistResponseDtoResponseEnum),
    );
    yield r'applicant_ref';
    yield serializers.serialize(
      object.applicantRef,
      specifiedType: const FullType(String),
    );
    if (object.note != null) {
      yield r'note';
      yield serializers.serialize(
        object.note,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryWaitlistResponseDto object, {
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
    required TertiaryWaitlistResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'response':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryWaitlistResponseDtoResponseEnum,
                    ),
                  )
                  as TertiaryWaitlistResponseDtoResponseEnum;
          result.response = valueDes;
          break;
        case r'applicant_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicantRef = valueDes;
          break;
        case r'note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.note = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryWaitlistResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryWaitlistResponseDtoBuilder();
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

class TertiaryWaitlistResponseDtoResponseEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCEPT')
  static const TertiaryWaitlistResponseDtoResponseEnum ACCEPT =
      _$tertiaryWaitlistResponseDtoResponseEnum_ACCEPT;
  @BuiltValueEnumConst(wireName: r'DECLINE')
  static const TertiaryWaitlistResponseDtoResponseEnum DECLINE =
      _$tertiaryWaitlistResponseDtoResponseEnum_DECLINE;

  static Serializer<TertiaryWaitlistResponseDtoResponseEnum> get serializer =>
      _$tertiaryWaitlistResponseDtoResponseEnumSerializer;

  const TertiaryWaitlistResponseDtoResponseEnum._(String name) : super(name);

  static BuiltSet<TertiaryWaitlistResponseDtoResponseEnum> get values =>
      _$tertiaryWaitlistResponseDtoResponseEnumValues;
  static TertiaryWaitlistResponseDtoResponseEnum valueOf(String name) =>
      _$tertiaryWaitlistResponseDtoResponseEnumValueOf(name);
}
