//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_model_claim_replay_refusal_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_claim_replay_report_dto.g.dart';

/// InstitutionModelClaimReplayReportDto
///
/// Properties:
/// * [scanned] - Claims scanned on this page
/// * [page]
/// * [limit]
/// * [refusals]
@BuiltValue()
abstract class InstitutionModelClaimReplayReportDto
    implements
        Built<
          InstitutionModelClaimReplayReportDto,
          InstitutionModelClaimReplayReportDtoBuilder
        > {
  /// Claims scanned on this page
  @BuiltValueField(wireName: r'scanned')
  int get scanned;

  @BuiltValueField(wireName: r'page')
  int get page;

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'refusals')
  BuiltList<InstitutionModelClaimReplayRefusalDto> get refusals;

  InstitutionModelClaimReplayReportDto._();

  factory InstitutionModelClaimReplayReportDto([
    void updates(InstitutionModelClaimReplayReportDtoBuilder b),
  ]) = _$InstitutionModelClaimReplayReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelClaimReplayReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelClaimReplayReportDto> get serializer =>
      _$InstitutionModelClaimReplayReportDtoSerializer();
}

class _$InstitutionModelClaimReplayReportDtoSerializer
    implements PrimitiveSerializer<InstitutionModelClaimReplayReportDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelClaimReplayReportDto,
    _$InstitutionModelClaimReplayReportDto,
  ];

  @override
  final String wireName = r'InstitutionModelClaimReplayReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelClaimReplayReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'scanned';
    yield serializers.serialize(
      object.scanned,
      specifiedType: const FullType(int),
    );
    yield r'page';
    yield serializers.serialize(
      object.page,
      specifiedType: const FullType(int),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(int),
    );
    yield r'refusals';
    yield serializers.serialize(
      object.refusals,
      specifiedType: const FullType(BuiltList, [
        FullType(InstitutionModelClaimReplayRefusalDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelClaimReplayReportDto object, {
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
    required InstitutionModelClaimReplayReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'scanned':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.scanned = valueDes;
          break;
        case r'page':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.page = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.limit = valueDes;
          break;
        case r'refusals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(InstitutionModelClaimReplayRefusalDto),
                    ]),
                  )
                  as BuiltList<InstitutionModelClaimReplayRefusalDto>;
          result.refusals.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelClaimReplayReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelClaimReplayReportDtoBuilder();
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
