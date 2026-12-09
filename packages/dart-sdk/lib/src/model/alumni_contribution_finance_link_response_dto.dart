//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_finance_link_response_dto.g.dart';

/// AlumniContributionFinanceLinkResponseDto
///
/// Properties:
/// * [id]
/// * [family]
/// * [state] - RECEIVED_SETTLED when created; a replay reports the current state
@BuiltValue()
abstract class AlumniContributionFinanceLinkResponseDto
    implements
        Built<
          AlumniContributionFinanceLinkResponseDto,
          AlumniContributionFinanceLinkResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'family')
  AlumniContributionFinanceLinkResponseDtoFamilyEnum get family;
  // enum familyEnum {  finance,  };

  /// RECEIVED_SETTLED when created; a replay reports the current state
  @BuiltValueField(wireName: r'state')
  String get state;

  AlumniContributionFinanceLinkResponseDto._();

  factory AlumniContributionFinanceLinkResponseDto([
    void updates(AlumniContributionFinanceLinkResponseDtoBuilder b),
  ]) = _$AlumniContributionFinanceLinkResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionFinanceLinkResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionFinanceLinkResponseDto> get serializer =>
      _$AlumniContributionFinanceLinkResponseDtoSerializer();
}

class _$AlumniContributionFinanceLinkResponseDtoSerializer
    implements PrimitiveSerializer<AlumniContributionFinanceLinkResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionFinanceLinkResponseDto,
    _$AlumniContributionFinanceLinkResponseDto,
  ];

  @override
  final String wireName = r'AlumniContributionFinanceLinkResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionFinanceLinkResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(
        AlumniContributionFinanceLinkResponseDtoFamilyEnum,
      ),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionFinanceLinkResponseDto object, {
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
    required AlumniContributionFinanceLinkResponseDtoBuilder result,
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
        case r'family':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionFinanceLinkResponseDtoFamilyEnum,
                    ),
                  )
                  as AlumniContributionFinanceLinkResponseDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionFinanceLinkResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionFinanceLinkResponseDtoBuilder();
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

class AlumniContributionFinanceLinkResponseDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'finance')
  static const AlumniContributionFinanceLinkResponseDtoFamilyEnum finance =
      _$alumniContributionFinanceLinkResponseDtoFamilyEnum_finance;

  static Serializer<AlumniContributionFinanceLinkResponseDtoFamilyEnum>
  get serializer =>
      _$alumniContributionFinanceLinkResponseDtoFamilyEnumSerializer;

  const AlumniContributionFinanceLinkResponseDtoFamilyEnum._(String name)
    : super(name);

  static BuiltSet<AlumniContributionFinanceLinkResponseDtoFamilyEnum>
  get values => _$alumniContributionFinanceLinkResponseDtoFamilyEnumValues;
  static AlumniContributionFinanceLinkResponseDtoFamilyEnum valueOf(
    String name,
  ) => _$alumniContributionFinanceLinkResponseDtoFamilyEnumValueOf(name);
}
