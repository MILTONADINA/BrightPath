//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_application_packet_check_dto.g.dart';

/// RecruitmentApplicationPacketCheckDto
///
/// Properties:
/// * [id]
/// * [kind]
@BuiltValue()
abstract class RecruitmentApplicationPacketCheckDto
    implements
        Built<
          RecruitmentApplicationPacketCheckDto,
          RecruitmentApplicationPacketCheckDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  RecruitmentApplicationPacketCheckDtoKindEnum get kind;
  // enum kindEnum {  reference,  background,  safeguarding,  };

  RecruitmentApplicationPacketCheckDto._();

  factory RecruitmentApplicationPacketCheckDto([
    void updates(RecruitmentApplicationPacketCheckDtoBuilder b),
  ]) = _$RecruitmentApplicationPacketCheckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentApplicationPacketCheckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentApplicationPacketCheckDto> get serializer =>
      _$RecruitmentApplicationPacketCheckDtoSerializer();
}

class _$RecruitmentApplicationPacketCheckDtoSerializer
    implements PrimitiveSerializer<RecruitmentApplicationPacketCheckDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentApplicationPacketCheckDto,
    _$RecruitmentApplicationPacketCheckDto,
  ];

  @override
  final String wireName = r'RecruitmentApplicationPacketCheckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentApplicationPacketCheckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        RecruitmentApplicationPacketCheckDtoKindEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentApplicationPacketCheckDto object, {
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
    required RecruitmentApplicationPacketCheckDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentApplicationPacketCheckDtoKindEnum,
                    ),
                  )
                  as RecruitmentApplicationPacketCheckDtoKindEnum;
          result.kind = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentApplicationPacketCheckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentApplicationPacketCheckDtoBuilder();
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

class RecruitmentApplicationPacketCheckDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reference')
  static const RecruitmentApplicationPacketCheckDtoKindEnum reference =
      _$recruitmentApplicationPacketCheckDtoKindEnum_reference;
  @BuiltValueEnumConst(wireName: r'background')
  static const RecruitmentApplicationPacketCheckDtoKindEnum background =
      _$recruitmentApplicationPacketCheckDtoKindEnum_background;
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const RecruitmentApplicationPacketCheckDtoKindEnum safeguarding =
      _$recruitmentApplicationPacketCheckDtoKindEnum_safeguarding;

  static Serializer<RecruitmentApplicationPacketCheckDtoKindEnum>
  get serializer => _$recruitmentApplicationPacketCheckDtoKindEnumSerializer;

  const RecruitmentApplicationPacketCheckDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<RecruitmentApplicationPacketCheckDtoKindEnum> get values =>
      _$recruitmentApplicationPacketCheckDtoKindEnumValues;
  static RecruitmentApplicationPacketCheckDtoKindEnum valueOf(String name) =>
      _$recruitmentApplicationPacketCheckDtoKindEnumValueOf(name);
}
