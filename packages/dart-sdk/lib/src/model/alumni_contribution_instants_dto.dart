//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_contribution_instant_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_instants_dto.g.dart';

/// AlumniContributionInstantsDto
///
/// Properties:
/// * [offerAt]
/// * [receiptAt]
/// * [acceptanceAt]
/// * [allocationAt]
/// * [serviceCompletedAt]
@BuiltValue()
abstract class AlumniContributionInstantsDto
    implements
        Built<
          AlumniContributionInstantsDto,
          AlumniContributionInstantsDtoBuilder
        > {
  @BuiltValueField(wireName: r'offer_at')
  AlumniContributionInstantDto? get offerAt;

  @BuiltValueField(wireName: r'receipt_at')
  AlumniContributionInstantDto? get receiptAt;

  @BuiltValueField(wireName: r'acceptance_at')
  AlumniContributionInstantDto? get acceptanceAt;

  @BuiltValueField(wireName: r'allocation_at')
  AlumniContributionInstantDto? get allocationAt;

  @BuiltValueField(wireName: r'service_completed_at')
  AlumniContributionInstantDto? get serviceCompletedAt;

  AlumniContributionInstantsDto._();

  factory AlumniContributionInstantsDto([
    void updates(AlumniContributionInstantsDtoBuilder b),
  ]) = _$AlumniContributionInstantsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionInstantsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionInstantsDto> get serializer =>
      _$AlumniContributionInstantsDtoSerializer();
}

class _$AlumniContributionInstantsDtoSerializer
    implements PrimitiveSerializer<AlumniContributionInstantsDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionInstantsDto,
    _$AlumniContributionInstantsDto,
  ];

  @override
  final String wireName = r'AlumniContributionInstantsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionInstantsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offer_at';
    yield object.offerAt == null
        ? null
        : serializers.serialize(
            object.offerAt,
            specifiedType: const FullType.nullable(
              AlumniContributionInstantDto,
            ),
          );
    yield r'receipt_at';
    yield object.receiptAt == null
        ? null
        : serializers.serialize(
            object.receiptAt,
            specifiedType: const FullType.nullable(
              AlumniContributionInstantDto,
            ),
          );
    yield r'acceptance_at';
    yield object.acceptanceAt == null
        ? null
        : serializers.serialize(
            object.acceptanceAt,
            specifiedType: const FullType.nullable(
              AlumniContributionInstantDto,
            ),
          );
    yield r'allocation_at';
    yield object.allocationAt == null
        ? null
        : serializers.serialize(
            object.allocationAt,
            specifiedType: const FullType.nullable(
              AlumniContributionInstantDto,
            ),
          );
    yield r'service_completed_at';
    yield object.serviceCompletedAt == null
        ? null
        : serializers.serialize(
            object.serviceCompletedAt,
            specifiedType: const FullType.nullable(
              AlumniContributionInstantDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionInstantsDto object, {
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
    required AlumniContributionInstantsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offer_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniContributionInstantDto,
                    ),
                  )
                  as AlumniContributionInstantDto?;
          if (valueDes == null) continue;
          result.offerAt.replace(valueDes);
          break;
        case r'receipt_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniContributionInstantDto,
                    ),
                  )
                  as AlumniContributionInstantDto?;
          if (valueDes == null) continue;
          result.receiptAt.replace(valueDes);
          break;
        case r'acceptance_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniContributionInstantDto,
                    ),
                  )
                  as AlumniContributionInstantDto?;
          if (valueDes == null) continue;
          result.acceptanceAt.replace(valueDes);
          break;
        case r'allocation_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniContributionInstantDto,
                    ),
                  )
                  as AlumniContributionInstantDto?;
          if (valueDes == null) continue;
          result.allocationAt.replace(valueDes);
          break;
        case r'service_completed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniContributionInstantDto,
                    ),
                  )
                  as AlumniContributionInstantDto?;
          if (valueDes == null) continue;
          result.serviceCompletedAt.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionInstantsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionInstantsDtoBuilder();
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
