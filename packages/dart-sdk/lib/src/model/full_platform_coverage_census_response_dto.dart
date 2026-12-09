//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/full_platform_coverage_counts_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/full_platform_coverage_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'full_platform_coverage_census_response_dto.g.dart';

/// FullPlatformCoverageCensusResponseDto
///
/// Properties:
/// * [gate] - Full-platform completion gate. Separate from any release-profile result; a green pilot never closes it.
/// * [counts]
/// * [openReasons] - One page (at most 100) of open reasons
/// * [page]
/// * [evaluatedAt] - Server time of this evaluation; never cached as current
/// * [registerDigest] - SHA-256 of the register snapshot evaluated
@BuiltValue()
abstract class FullPlatformCoverageCensusResponseDto
    implements
        Built<
          FullPlatformCoverageCensusResponseDto,
          FullPlatformCoverageCensusResponseDtoBuilder
        > {
  /// Full-platform completion gate. Separate from any release-profile result; a green pilot never closes it.
  @BuiltValueField(wireName: r'gate')
  FullPlatformCoverageCensusResponseDtoGateEnum get gate;
  // enum gateEnum {  OPEN,  CLOSED,  };

  @BuiltValueField(wireName: r'counts')
  FullPlatformCoverageCountsDto get counts;

  /// One page (at most 100) of open reasons
  @BuiltValueField(wireName: r'openReasons')
  BuiltList<String> get openReasons;

  @BuiltValueField(wireName: r'page')
  FullPlatformCoveragePageDto get page;

  /// Server time of this evaluation; never cached as current
  @BuiltValueField(wireName: r'evaluatedAt')
  String get evaluatedAt;

  /// SHA-256 of the register snapshot evaluated
  @BuiltValueField(wireName: r'registerDigest')
  String get registerDigest;

  FullPlatformCoverageCensusResponseDto._();

  factory FullPlatformCoverageCensusResponseDto([
    void updates(FullPlatformCoverageCensusResponseDtoBuilder b),
  ]) = _$FullPlatformCoverageCensusResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FullPlatformCoverageCensusResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FullPlatformCoverageCensusResponseDto> get serializer =>
      _$FullPlatformCoverageCensusResponseDtoSerializer();
}

class _$FullPlatformCoverageCensusResponseDtoSerializer
    implements PrimitiveSerializer<FullPlatformCoverageCensusResponseDto> {
  @override
  final Iterable<Type> types = const [
    FullPlatformCoverageCensusResponseDto,
    _$FullPlatformCoverageCensusResponseDto,
  ];

  @override
  final String wireName = r'FullPlatformCoverageCensusResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FullPlatformCoverageCensusResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'gate';
    yield serializers.serialize(
      object.gate,
      specifiedType: const FullType(
        FullPlatformCoverageCensusResponseDtoGateEnum,
      ),
    );
    yield r'counts';
    yield serializers.serialize(
      object.counts,
      specifiedType: const FullType(FullPlatformCoverageCountsDto),
    );
    yield r'openReasons';
    yield serializers.serialize(
      object.openReasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'page';
    yield serializers.serialize(
      object.page,
      specifiedType: const FullType(FullPlatformCoveragePageDto),
    );
    yield r'evaluatedAt';
    yield serializers.serialize(
      object.evaluatedAt,
      specifiedType: const FullType(String),
    );
    yield r'registerDigest';
    yield serializers.serialize(
      object.registerDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FullPlatformCoverageCensusResponseDto object, {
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
    required FullPlatformCoverageCensusResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'gate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FullPlatformCoverageCensusResponseDtoGateEnum,
                    ),
                  )
                  as FullPlatformCoverageCensusResponseDtoGateEnum;
          result.gate = valueDes;
          break;
        case r'counts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FullPlatformCoverageCountsDto,
                    ),
                  )
                  as FullPlatformCoverageCountsDto;
          result.counts.replace(valueDes);
          break;
        case r'openReasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.openReasons.replace(valueDes);
          break;
        case r'page':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FullPlatformCoveragePageDto),
                  )
                  as FullPlatformCoveragePageDto;
          result.page.replace(valueDes);
          break;
        case r'evaluatedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evaluatedAt = valueDes;
          break;
        case r'registerDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registerDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FullPlatformCoverageCensusResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FullPlatformCoverageCensusResponseDtoBuilder();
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

class FullPlatformCoverageCensusResponseDtoGateEnum extends EnumClass {
  /// Full-platform completion gate. Separate from any release-profile result; a green pilot never closes it.
  @BuiltValueEnumConst(wireName: r'OPEN')
  static const FullPlatformCoverageCensusResponseDtoGateEnum OPEN =
      _$fullPlatformCoverageCensusResponseDtoGateEnum_OPEN;

  /// Full-platform completion gate. Separate from any release-profile result; a green pilot never closes it.
  @BuiltValueEnumConst(wireName: r'CLOSED')
  static const FullPlatformCoverageCensusResponseDtoGateEnum CLOSED =
      _$fullPlatformCoverageCensusResponseDtoGateEnum_CLOSED;

  static Serializer<FullPlatformCoverageCensusResponseDtoGateEnum>
  get serializer => _$fullPlatformCoverageCensusResponseDtoGateEnumSerializer;

  const FullPlatformCoverageCensusResponseDtoGateEnum._(String name)
    : super(name);

  static BuiltSet<FullPlatformCoverageCensusResponseDtoGateEnum> get values =>
      _$fullPlatformCoverageCensusResponseDtoGateEnumValues;
  static FullPlatformCoverageCensusResponseDtoGateEnum valueOf(String name) =>
      _$fullPlatformCoverageCensusResponseDtoGateEnumValueOf(name);
}
