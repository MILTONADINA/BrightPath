//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/admissions_evidence_item_view_dto.dart';
import 'package:brightpath_api/src/model/admissions_evidence_upload_capability_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_evidence_reservation_view_dto.g.dart';

/// AdmissionsEvidenceReservationViewDto
///
/// Properties:
/// * [item]
/// * [upload] - Null on a replay: a capability is issued once and never re-minted
@BuiltValue()
abstract class AdmissionsEvidenceReservationViewDto
    implements
        Built<
          AdmissionsEvidenceReservationViewDto,
          AdmissionsEvidenceReservationViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'item')
  AdmissionsEvidenceItemViewDto get item;

  /// Null on a replay: a capability is issued once and never re-minted
  @BuiltValueField(wireName: r'upload')
  AdmissionsEvidenceUploadCapabilityDto? get upload;

  AdmissionsEvidenceReservationViewDto._();

  factory AdmissionsEvidenceReservationViewDto([
    void updates(AdmissionsEvidenceReservationViewDtoBuilder b),
  ]) = _$AdmissionsEvidenceReservationViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsEvidenceReservationViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsEvidenceReservationViewDto> get serializer =>
      _$AdmissionsEvidenceReservationViewDtoSerializer();
}

class _$AdmissionsEvidenceReservationViewDtoSerializer
    implements PrimitiveSerializer<AdmissionsEvidenceReservationViewDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsEvidenceReservationViewDto,
    _$AdmissionsEvidenceReservationViewDto,
  ];

  @override
  final String wireName = r'AdmissionsEvidenceReservationViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsEvidenceReservationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'item';
    yield serializers.serialize(
      object.item,
      specifiedType: const FullType(AdmissionsEvidenceItemViewDto),
    );
    yield r'upload';
    yield object.upload == null
        ? null
        : serializers.serialize(
            object.upload,
            specifiedType: const FullType.nullable(
              AdmissionsEvidenceUploadCapabilityDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsEvidenceReservationViewDto object, {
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
    required AdmissionsEvidenceReservationViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'item':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsEvidenceItemViewDto,
                    ),
                  )
                  as AdmissionsEvidenceItemViewDto;
          result.item.replace(valueDes);
          break;
        case r'upload':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AdmissionsEvidenceUploadCapabilityDto,
                    ),
                  )
                  as AdmissionsEvidenceUploadCapabilityDto?;
          if (valueDes == null) continue;
          result.upload.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsEvidenceReservationViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsEvidenceReservationViewDtoBuilder();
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
