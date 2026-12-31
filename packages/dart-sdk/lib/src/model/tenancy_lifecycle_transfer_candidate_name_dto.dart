//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_transfer_candidate_name_dto.g.dart';

/// TenancyLifecycleTransferCandidateNameDto
///
/// Properties:
/// * [fullName]
@BuiltValue()
abstract class TenancyLifecycleTransferCandidateNameDto
    implements
        Built<TenancyLifecycleTransferCandidateNameDto,
            TenancyLifecycleTransferCandidateNameDtoBuilder> {
  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  TenancyLifecycleTransferCandidateNameDto._();

  factory TenancyLifecycleTransferCandidateNameDto(
          [void updates(TenancyLifecycleTransferCandidateNameDtoBuilder b)]) =
      _$TenancyLifecycleTransferCandidateNameDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleTransferCandidateNameDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleTransferCandidateNameDto> get serializer =>
      _$TenancyLifecycleTransferCandidateNameDtoSerializer();
}

class _$TenancyLifecycleTransferCandidateNameDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleTransferCandidateNameDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleTransferCandidateNameDto,
    _$TenancyLifecycleTransferCandidateNameDto
  ];

  @override
  final String wireName = r'TenancyLifecycleTransferCandidateNameDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleTransferCandidateNameDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'full_name';
    yield object.fullName == null
        ? null
        : serializers.serialize(
            object.fullName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleTransferCandidateNameDto object, {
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
    required TenancyLifecycleTransferCandidateNameDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.fullName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleTransferCandidateNameDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleTransferCandidateNameDtoBuilder();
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
