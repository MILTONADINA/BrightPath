//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'referral_status_dto.g.dart';

/// ReferralStatusDto
///
/// Properties:
/// * [id]
/// * [status]
/// * [statusAt]
@BuiltValue()
abstract class ReferralStatusDto
    implements Built<ReferralStatusDto, ReferralStatusDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'status')
  ReferralStatusDtoStatusEnum get status;
  // enum statusEnum {  submitted,  };

  @BuiltValueField(wireName: r'status_at')
  DateTime get statusAt;

  ReferralStatusDto._();

  factory ReferralStatusDto([void updates(ReferralStatusDtoBuilder b)]) =
      _$ReferralStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReferralStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReferralStatusDto> get serializer =>
      _$ReferralStatusDtoSerializer();
}

class _$ReferralStatusDtoSerializer
    implements PrimitiveSerializer<ReferralStatusDto> {
  @override
  final Iterable<Type> types = const [ReferralStatusDto, _$ReferralStatusDto];

  @override
  final String wireName = r'ReferralStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReferralStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ReferralStatusDtoStatusEnum),
    );
    yield r'status_at';
    yield serializers.serialize(
      object.statusAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReferralStatusDto object, {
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
    required ReferralStatusDtoBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ReferralStatusDtoStatusEnum),
                  )
                  as ReferralStatusDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'status_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.statusAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReferralStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReferralStatusDtoBuilder();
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

class ReferralStatusDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'submitted')
  static const ReferralStatusDtoStatusEnum submitted =
      _$referralStatusDtoStatusEnum_submitted;

  static Serializer<ReferralStatusDtoStatusEnum> get serializer =>
      _$referralStatusDtoStatusEnumSerializer;

  const ReferralStatusDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ReferralStatusDtoStatusEnum> get values =>
      _$referralStatusDtoStatusEnumValues;
  static ReferralStatusDtoStatusEnum valueOf(String name) =>
      _$referralStatusDtoStatusEnumValueOf(name);
}
