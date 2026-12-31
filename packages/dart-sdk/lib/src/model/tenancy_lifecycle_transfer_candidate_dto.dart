//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tenancy_lifecycle_transfer_candidate_name_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_transfer_candidate_dto.g.dart';

/// TenancyLifecycleTransferCandidateDto
///
/// Properties:
/// * [id]
/// * [staffNumber]
/// * [profiles]
@BuiltValue()
abstract class TenancyLifecycleTransferCandidateDto
    implements
        Built<TenancyLifecycleTransferCandidateDto,
            TenancyLifecycleTransferCandidateDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_number')
  String? get staffNumber;

  @BuiltValueField(wireName: r'profiles')
  TenancyLifecycleTransferCandidateNameDto? get profiles;

  TenancyLifecycleTransferCandidateDto._();

  factory TenancyLifecycleTransferCandidateDto(
          [void updates(TenancyLifecycleTransferCandidateDtoBuilder b)]) =
      _$TenancyLifecycleTransferCandidateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleTransferCandidateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleTransferCandidateDto> get serializer =>
      _$TenancyLifecycleTransferCandidateDtoSerializer();
}

class _$TenancyLifecycleTransferCandidateDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleTransferCandidateDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleTransferCandidateDto,
    _$TenancyLifecycleTransferCandidateDto
  ];

  @override
  final String wireName = r'TenancyLifecycleTransferCandidateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleTransferCandidateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'staff_number';
    yield object.staffNumber == null
        ? null
        : serializers.serialize(
            object.staffNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'profiles';
    yield object.profiles == null
        ? null
        : serializers.serialize(
            object.profiles,
            specifiedType: const FullType.nullable(
                TenancyLifecycleTransferCandidateNameDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleTransferCandidateDto object, {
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
    required TenancyLifecycleTransferCandidateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'staff_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.staffNumber = valueDes;
          break;
        case r'profiles':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
                TenancyLifecycleTransferCandidateNameDto),
          ) as TenancyLifecycleTransferCandidateNameDto?;
          if (valueDes == null) continue;
          result.profiles.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleTransferCandidateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleTransferCandidateDtoBuilder();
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
